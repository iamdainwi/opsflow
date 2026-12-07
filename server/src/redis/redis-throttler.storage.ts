import { Logger } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { Redis } from 'ioredis';

// Sliding window over a sorted set. Runs as one Lua script so concurrent replicas can't interleave,
// and uses Redis TIME so replicas with skewed clocks agree on the window.
const SLIDING_WINDOW = `
local t = redis.call('TIME')
local now = t[1] * 1000 + math.floor(t[2] / 1000)
local window = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, now - window)
redis.call('ZADD', KEYS[1], now, ARGV[2])
redis.call('PEXPIRE', KEYS[1], window)
local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
return { redis.call('ZCARD', KEYS[1]), tonumber(oldest[2]), now }
`;

export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(RedisThrottlerStorage.name);
  private sequence = 0;

  constructor(private readonly redis: Redis) {}

  async increment(key: string, ttl: number, limit: number) {
    try {
      // Unique member per hit so simultaneous requests in the same millisecond all count.
      const member = `${process.pid}-${++this.sequence}-${Math.random()}`;
      const [hits, oldest, now] = (await this.redis.eval(
        SLIDING_WINDOW,
        1,
        `throttle:${key}`,
        ttl,
        member,
      )) as [number, number, number];

      // The guard only rejects when the storage reports isBlocked, so the limit is enforced here.
      const timeToExpire = Math.max(1, Math.ceil((oldest + ttl - now) / 1000));
      const isBlocked = hits > limit;
      return {
        totalHits: hits,
        timeToExpire,
        isBlocked,
        timeToBlockExpire: isBlocked ? timeToExpire : 0,
      };
    } catch (error) {
      // Fail open: an unavailable limiter shouldn't take the API down with it.
      this.logger.error(
        `Rate limiter unavailable: ${(error as Error).message}`,
      );
      return {
        totalHits: 0,
        timeToExpire: 0,
        isBlocked: false,
        timeToBlockExpire: 0,
      };
    }
  }
}
