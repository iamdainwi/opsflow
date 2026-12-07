import { CacheService } from './cache.service.js';

describe('CacheService', () => {
  const redis = { get: vi.fn(), set: vi.fn(), del: vi.fn() };
  const cache = new CacheService(redis as never);

  beforeEach(() => vi.clearAllMocks());

  it('parses stored JSON and returns null on a miss', async () => {
    redis.get.mockResolvedValueOnce('{"a":1}').mockResolvedValueOnce(null);
    await expect(cache.getJson('k')).resolves.toEqual({ a: 1 });
    await expect(cache.getJson('k')).resolves.toBeNull();
  });

  it('stores JSON with a TTL', async () => {
    await cache.setJson('k', { a: 1 }, 120);
    expect(redis.set).toHaveBeenCalledWith('k', '{"a":1}', 'EX', 120);
  });

  it('treats corrupt cache values as a miss', async () => {
    redis.get.mockResolvedValue('not json');
    await expect(cache.getJson('k')).resolves.toBeNull();
  });

  it('never throws when Redis fails', async () => {
    redis.get.mockRejectedValue(new Error('down'));
    redis.set.mockRejectedValue(new Error('down'));
    redis.del.mockRejectedValue(new Error('down'));
    await expect(cache.getJson('k')).resolves.toBeNull();
    await expect(cache.setJson('k', 1, 1)).resolves.toBeUndefined();
    await expect(cache.del('k')).resolves.toBeUndefined();
  });
});
