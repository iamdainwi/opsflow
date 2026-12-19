import { queryResult } from '../../test/helpers/query-mock.js';
import {
  STATS_CACHE_KEY,
  STATS_TTL_SECONDS,
  TicketStatsService,
} from './ticket-stats.service.js';

describe('TicketStatsService', () => {
  const cache = { getJson: vi.fn(), setJson: vi.fn(), del: vi.fn() };
  const db = { select: vi.fn() };
  const service = new TicketStatsService(db as never, cache as never);

  const mockDb = (avg: string | null) => {
    db.select
      .mockReturnValueOnce(queryResult([])) // decisions subquery
      .mockReturnValueOnce(
        queryResult([
          { key: 'OPEN', total: 3 },
          { key: 'APPROVED', total: 1 },
        ]),
      )
      .mockReturnValueOnce(queryResult([{ key: 'HIGH', total: 4 }]))
      .mockReturnValueOnce(queryResult([{ avg }]));
  };

  beforeEach(() => vi.clearAllMocks());

  it('returns the cached value without touching the database', async () => {
    const cached = { total: 9 };
    cache.getJson.mockResolvedValue(cached);
    await expect(service.getStats()).resolves.toBe(cached);
    expect(db.select).not.toHaveBeenCalled();
    expect(cache.setJson).not.toHaveBeenCalled();
  });

  it('computes on a miss, zero-fills categories, and caches for 120 seconds', async () => {
    cache.getJson.mockResolvedValue(null);
    mockDb('3600.4');

    const stats = await service.getStats();

    expect(stats.total).toBe(4);
    expect(stats.byStatus).toEqual({
      OPEN: 3,
      IN_REVIEW: 0,
      APPROVED: 1,
      REJECTED: 0,
      CLOSED: 0,
      IN_FULFILLMENT: 0,
      FULFILLED: 0,
      CANCELLED: 0,
      CHANGES_REQUESTED: 0,
    });
    expect(stats.byPriority).toEqual({
      LOW: 0,
      MEDIUM: 0,
      HIGH: 4,
      CRITICAL: 0,
    });
    expect(stats.avgResolutionSeconds).toBe(3600);
    expect(STATS_TTL_SECONDS).toBe(120);
    expect(cache.setJson).toHaveBeenCalledWith(STATS_CACHE_KEY, stats, 120);
  });

  it('reports a null average when nothing has been decided', async () => {
    cache.getJson.mockResolvedValue(null);
    mockDb(null);
    expect((await service.getStats()).avgResolutionSeconds).toBeNull();
  });

  it('invalidates by deleting the dashboard key', async () => {
    await service.invalidate();
    expect(cache.del).toHaveBeenCalledWith('tickets:dashboard:stats');
  });
});
