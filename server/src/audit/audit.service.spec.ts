import { queryResult } from '../../test/helpers/query-mock.js';
import { AuditService } from './audit.service.js';

describe('AuditService', () => {
  const values = vi.fn();
  const executor = { insert: vi.fn(() => ({ values })) };
  const db = { select: vi.fn() };
  const service = new AuditService(db as never);

  it('inserts through the caller executor, defaulting optional fields to null', async () => {
    await service.record(executor as never, {
      actorId: 'u1',
      action: 'USER_ROLE_CHANGED',
    });
    expect(values).toHaveBeenCalledWith({
      ticketId: null,
      actorId: 'u1',
      action: 'USER_ROLE_CHANGED',
      previousState: null,
      newState: null,
    });
  });

  it('exposes no way to modify or remove entries', () => {
    expect(service).not.toHaveProperty('update');
    expect(service).not.toHaveProperty('delete');
    expect(service).not.toHaveProperty('remove');
  });

  it('reads the timeline in insertion order', async () => {
    const rows = [{ id: 'a' }, { id: 'b' }];
    const query = queryResult(rows);
    db.select.mockReturnValue(query);
    await expect(service.findByTicket('t1')).resolves.toEqual(rows);
    expect(query.calls).toEqual(['from', 'innerJoin', 'where', 'orderBy']);
  });
});
