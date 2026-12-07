import { RedisThrottlerStorage } from './redis-throttler.storage.js';

describe('RedisThrottlerStorage', () => {
  const redis = { eval: vi.fn() };
  const storage = new RedisThrottlerStorage(redis as never);

  it('allows requests up to the limit', async () => {
    redis.eval.mockResolvedValue([3, 1_000, 2_000]);
    const result = await storage.increment('k', 60_000, 3);
    expect(result).toMatchObject({ totalHits: 3, isBlocked: false });
  });

  it('blocks the request that exceeds the limit and reports when the window frees up', async () => {
    redis.eval.mockResolvedValue([4, 1_000, 31_000]);
    const result = await storage.increment('k', 60_000, 3);
    expect(result).toMatchObject({
      totalHits: 4,
      isBlocked: true,
      timeToExpire: 30,
      timeToBlockExpire: 30,
    });
  });

  it('fails open when Redis is unavailable', async () => {
    redis.eval.mockRejectedValue(new Error('connection refused'));
    const result = await storage.increment('k', 60_000, 3);
    expect(result.isBlocked).toBe(false);
  });
});
