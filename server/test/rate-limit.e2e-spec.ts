import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Redis } from 'ioredis';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { REDIS_CLIENT } from '../src/redis/redis.constants.js';

// Hoisted: ConfigModule validates the environment when AppModule is imported.
vi.hoisted(() => {
  process.env.RATE_LIMIT_LOGIN = '3';
  process.env.RATE_LIMIT_GENERAL = '5';
});

describe('Rate limiting (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();

    const redis: Redis = app.get(REDIS_CLIENT);
    const keys = await redis.keys('throttle:*');
    if (keys.length) await redis.del(...keys);
  });

  afterAll(() => app.close());

  it('limits login attempts per IP and reports Retry-After', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'nobody@e2e.test', password: 'whatever123' });

    for (let i = 0; i < 3; i++) await attempt().expect(401);
    const blocked = await attempt().expect(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(blocked.body).toMatchObject({ statusCode: 429 });
  });

  it('applies the general limit to other endpoints but never to /health', async () => {
    const hit = () => request(app.getHttpServer()).get('/tickets');
    for (let i = 0; i < 5; i++) await hit().expect(401);
    await hit().expect(429);

    for (let i = 0; i < 10; i++) {
      await request(app.getHttpServer()).get('/health').expect(200);
    }
  });
});
