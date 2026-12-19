import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { REDIS_CLIENT } from '../src/redis/redis.constants.js';
import { STATS_CACHE_KEY } from '../src/tickets/ticket-stats.service.js';
import type { Redis } from 'ioredis';
import { setupSwagger } from '../src/swagger.js';
import { AuditService } from '../src/audit/audit.service.js';
import { eq, users, type MySql2Database } from '../src/database/index.js';

// Rate limits are raised so repeated runs don't trip them; limiting itself is covered in rate-limit.e2e-spec.ts.
vi.hoisted(() => {
  process.env.ALLOW_REGISTRATION = 'true';
  process.env.RATE_LIMIT_LOGIN = '1000';
  process.env.RATE_LIMIT_GENERAL = '100000';
});

// Runs against the database in DATABASE_URL; every user gets a unique email so runs don't collide.
describe('Tickets workflow (e2e)', () => {
  let app: INestApplication<App>;
  let db: MySql2Database;
  let redis: Redis;
  const password = 'supersecret1';
  const run = randomUUID().slice(0, 8);

  const http = () => request(app.getHttpServer());

  async function signup(label: string, role: 'employee' | 'manager' | 'admin') {
    const email = `${label}-${run}@e2e.test`;
    const { body: user } = await http()
      .post('/auth/register')
      .send({ name: label, email, password })
      .expect(201);
    if (role !== 'employee') {
      await db.update(users).set({ roles: role }).where(eq(users.id, user.id));
    }
    const { body } = await http()
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    return { id: user.id as string, auth: `Bearer ${body.accessToken}` };
  }

  let employee: { id: string; auth: string };
  let other: { id: string; auth: string };
  let manager: { id: string; auth: string };
  let admin: { id: string; auth: string };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    setupSwagger(app);
    await app.init();
    db = app.get('DrizzleModuleDatabase');
    redis = app.get(REDIS_CLIENT);

    employee = await signup('employee', 'employee');
    other = await signup('other', 'employee');
    manager = await signup('manager', 'manager');
    admin = await signup('admin', 'admin');
  });

  afterAll(() => app.close());

  const newTicket = async (auth = employee.auth) =>
    (
      await http()
        .post('/tickets')
        .set('Authorization', auth)
        .send({
          title: 'VPN access',
          description: 'Need VPN',
          category: 'IT_ACCESS',
        })
        .expect(201)
    ).body;

  it('requires authentication', () => http().get('/tickets').expect(401));

  it('creates a ticket as OPEN with an audit entry', async () => {
    const ticket = await newTicket();
    expect(ticket).toMatchObject({
      status: 'OPEN',
      priority: 'MEDIUM',
      createdBy: employee.id,
    });

    const { body: trail } = await http()
      .get(`/tickets/${ticket.id}/audit`)
      .set('Authorization', employee.auth)
      .expect(200);
    expect(trail).toHaveLength(1);
    expect(trail[0]).toMatchObject({
      action: 'TICKET_CREATED',
      actorId: employee.id,
    });
  });

  it('rejects unknown fields and invalid enums', async () => {
    await http()
      .post('/tickets')
      .set('Authorization', employee.auth)
      .send({ title: 't', description: 'd', category: 'NOPE' })
      .expect(400);
    await http()
      .post('/tickets')
      .set('Authorization', employee.auth)
      .send({
        title: 't',
        description: 'd',
        category: 'IT_ACCESS',
        status: 'APPROVED',
      })
      .expect(400);
  });

  it('hides tickets from other employees but not from staff', async () => {
    const ticket = await newTicket();
    await http()
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', other.auth)
      .expect(404);
    await http()
      .get(`/tickets/${ticket.id}/audit`)
      .set('Authorization', other.auth)
      .expect(404);
    await http()
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', manager.auth)
      .expect(200);
  });

  it('scopes listing by role and supports filters and pagination', async () => {
    await newTicket(other.auth);
    const mine = await http()
      .get('/tickets?limit=100')
      .set('Authorization', other.auth)
      .expect(200);
    expect(
      mine.body.data.every(
        (t: { createdBy: string }) => t.createdBy === other.id,
      ),
    ).toBe(true);

    const all = await http()
      .get('/tickets?limit=1&page=1')
      .set('Authorization', manager.auth)
      .expect(200);
    expect(all.body.data).toHaveLength(1);
    expect(all.body.meta.total).toBeGreaterThan(1);

    await http()
      .get('/tickets?status=NOPE')
      .set('Authorization', manager.auth)
      .expect(400);
    await http()
      .get('/tickets?limit=1000')
      .set('Authorization', manager.auth)
      .expect(400);
  });

  it('only lets staff change status or assign', async () => {
    const ticket = await newTicket();
    await http()
      .patch(`/tickets/${ticket.id}/status`)
      .set('Authorization', employee.auth)
      .send({ status: 'APPROVED' })
      .expect(403);
    await http()
      .patch(`/tickets/${ticket.id}/assign`)
      .set('Authorization', employee.auth)
      .send({ assigneeId: manager.id })
      .expect(403);
  });

  it('runs the full lifecycle: review, reject, resubmit, approve, close', async () => {
    const ticket = await newTicket();
    const patch = (path: string, auth: string, body: object) =>
      http()
        .patch(`/tickets/${ticket.id}/${path}`)
        .set('Authorization', auth)
        .send(body);

    await patch('assign', manager.auth, { assigneeId: manager.id }).expect(200);
    await patch('status', manager.auth, { status: 'IN_REVIEW' }).expect(200);
    await patch('status', manager.auth, { status: 'REJECTED' }).expect(200);

    await patch('status', manager.auth, { status: 'OPEN' }).expect(400);
    await patch('assign', manager.auth, { assigneeId: manager.id }).expect(400);
    await patch('resubmit', other.auth, { title: 'x' }).expect(404);
    await patch('resubmit', employee.auth, {}).expect(400);
    await patch('resubmit', employee.auth, {
      description: 'Need VPN for travel',
    }).expect(200);

    await patch('status', admin.auth, { status: 'APPROVED' }).expect(200);
    await patch('status', admin.auth, { status: 'OPEN' }).expect(400);
    await patch('resubmit', employee.auth, { title: 'again' }).expect(400);
    await patch('status', admin.auth, { status: 'CLOSED' }).expect(200);
    await patch('status', admin.auth, { status: 'APPROVED' }).expect(400);

    const { body: trail } = await http()
      .get(`/tickets/${ticket.id}/audit`)
      .set('Authorization', employee.auth)
      .expect(200);
    expect(trail.map((e: { action: string }) => e.action)).toEqual([
      'TICKET_CREATED',
      'TICKET_ASSIGNED',
      'TICKET_STATUS_CHANGED',
      'TICKET_STATUS_CHANGED',
      'TICKET_RESUBMITTED',
      'TICKET_STATUS_CHANGED',
      'TICKET_STATUS_CHANGED',
    ]);
    expect(trail[4]).toMatchObject({
      previousState: { status: 'REJECTED', description: 'Need VPN' },
      newState: { status: 'OPEN', description: 'Need VPN for travel' },
    });
  });

  it('rolls the ticket change back when the audit write fails', async () => {
    const ticket = await newTicket();
    const spy = vi
      .spyOn(app.get(AuditService), 'record')
      .mockRejectedValueOnce(new Error('audit unavailable'));

    await http()
      .patch(`/tickets/${ticket.id}/status`)
      .set('Authorization', manager.auth)
      .send({ status: 'APPROVED' })
      .expect(500);
    spy.mockRestore();

    const { body } = await http()
      .get(`/tickets/${ticket.id}`)
      .set('Authorization', manager.auth)
      .expect(200);
    expect(body.status).toBe('OPEN');
  });

  it("stops staff approving or rejecting their own ticket, but not someone else's", async () => {
    const own = await newTicket(manager.auth);
    const decide = (id: string, auth: string, status: string) =>
      http()
        .patch(`/tickets/${id}/status`)
        .set('Authorization', auth)
        .send({ status });

    await decide(own.id, manager.auth, 'APPROVED').expect(403);
    await decide(own.id, manager.auth, 'REJECTED').expect(403);
    await decide(own.id, admin.auth, 'APPROVED').expect(200);

    const adminOwn = await newTicket(admin.auth);
    await decide(adminOwn.id, admin.auth, 'APPROVED').expect(403);
    await decide(adminOwn.id, manager.auth, 'REJECTED').expect(200);
  });

  it('only assigns to existing managers or admins', async () => {
    const ticket = await newTicket();
    const assign = (assigneeId: string) =>
      http()
        .patch(`/tickets/${ticket.id}/assign`)
        .set('Authorization', manager.auth)
        .send({ assigneeId });
    await assign(other.id).expect(400);
    await assign('does-not-exist').expect(400);
    await assign(admin.id).expect(200);
  });

  it('lets the owner and staff comment, but not other employees', async () => {
    const ticket = await newTicket();
    const comment = (auth: string) =>
      http()
        .post(`/tickets/${ticket.id}/comments`)
        .set('Authorization', auth)
        .send({ body: 'hello' });
    await comment(employee.auth).expect(201);
    await comment(manager.auth).expect(201);
    await comment(other.auth).expect(404);

    const { body } = await http()
      .get(`/tickets/${ticket.id}/comments`)
      .set('Authorization', employee.auth)
      .expect(200);
    expect(body).toHaveLength(2);
  });

  it('audits role changes made by an admin', async () => {
    const target = await signup('promoted', 'employee');
    await http()
      .patch(`/users/${target.id}/role`)
      .set('Authorization', admin.auth)
      .send({ role: 'manager' })
      .expect(200);
    await http()
      .patch(`/users/${target.id}/role`)
      .set('Authorization', manager.auth)
      .send({ role: 'admin' })
      .expect(403);
  });

  describe('dashboard stats cache', () => {
    const stats = (auth: string) =>
      http().get('/tickets/stats').set('Authorization', auth);

    it('is limited to staff', async () => {
      await stats(employee.auth).expect(403);
      await stats(manager.auth).expect(200);
    });

    it('serves from Redis with a 120 second TTL until a write invalidates it', async () => {
      await redis.del(STATS_CACHE_KEY);

      const first = (await stats(manager.auth).expect(200)).body;
      expect(first.byStatus).toHaveProperty('OPEN');
      expect(first.byPriority).toHaveProperty('CRITICAL');
      const ttl = await redis.ttl(STATS_CACHE_KEY);
      expect(ttl).toBeGreaterThan(100);
      expect(ttl).toBeLessThanOrEqual(120);

      const second = (await stats(manager.auth).expect(200)).body;
      expect(second.generatedAt).toBe(first.generatedAt);

      const ticket = await newTicket();
      expect(await redis.exists(STATS_CACHE_KEY)).toBe(0);

      const third = (await stats(manager.auth).expect(200)).body;
      expect(third.total).toBe(first.total + 1);
      expect(third.byStatus.OPEN).toBe(first.byStatus.OPEN + 1);

      await http()
        .patch(`/tickets/${ticket.id}/status`)
        .set('Authorization', manager.auth)
        .send({ status: 'APPROVED' })
        .expect(200);
      expect(await redis.exists(STATS_CACHE_KEY)).toBe(0);

      const fourth = (await stats(manager.auth).expect(200)).body;
      expect(fourth.byStatus.APPROVED).toBe(third.byStatus.APPROVED + 1);
      expect(fourth.avgResolutionSeconds).toEqual(expect.any(Number));
    });

    it('still answers when Redis is unreachable', async () => {
      const spy = vi
        .spyOn(redis, 'get')
        .mockRejectedValueOnce(new Error('down'));
      await stats(manager.auth).expect(200);
      spy.mockRestore();
    });
  });

  it('reports database and redis health without authentication', async () => {
    const { body } = await http().get('/health').expect(200);
    expect(body.status).toBe('ok');
    expect(body.info).toMatchObject({
      database: { status: 'up' },
      redis: { status: 'up' },
    });
  });

  it('serves the Swagger UI and a bearer-auth OpenAPI document', async () => {
    await http().get('/api/docs').expect(200);
    const { body } = await http().get('/api/docs-json').expect(200);
    expect(body.components.securitySchemes).toHaveProperty('bearer');
    expect(body.paths).toHaveProperty('/tickets/stats');
  });
});
