import { Controller, Get, Inject } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  HealthIndicatorService,
} from '@nestjs/terminus';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Redis } from 'ioredis';
import { Public } from '../common/decorators/public.decorator.js';
import { InjectDrizzle, sql, type MySql2Database } from '../database/index.js';
import { REDIS_CLIENT } from '../redis/redis.constants.js';

const PROBE_TIMEOUT_MS = 3000;

const withTimeout = <T>(promise: Promise<T>) =>
  Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error('timed out')),
        PROBE_TIMEOUT_MS,
      ).unref(),
    ),
  ]);

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly indicators: HealthIndicatorService,
    @InjectDrizzle() private readonly db: MySql2Database,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  @Get('live')
  @Public()
  @SkipThrottle()
  live() {
    return { status: 'ok' };
  }
  @Get()
  @Public()
  @SkipThrottle()
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.probe('database', () => this.db.execute(sql`select 1`)),
      () => this.probe('redis', () => this.redis.ping()),
    ]);
  }

  private async probe<K extends string>(key: K, fn: () => Promise<unknown>) {
    const session = this.indicators.check(key);
    try {
      await withTimeout(fn());
      return session.up();
    } catch (error) {
      return session.down({ message: (error as Error).message });
    }
  }
}
