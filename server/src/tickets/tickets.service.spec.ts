import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { queryResult } from '../../test/helpers/query-mock.js';
import type { AuthUser } from '../auth/auth.types.js';
import type { Ticket } from '../database/index.js';
import { TicketsService } from './tickets.service.js';

const manager: AuthUser = { id: 'm1', email: 'm@x.com', role: 'manager' };
const employee: AuthUser = { id: 'e1', email: 'e@x.com', role: 'employee' };

const ticket = (overrides: Partial<Ticket> = {}): Ticket => ({
  id: 't1',
  number: 1,
  version: 1,
  policy: null,
  answers: null,
  dueAt: null,
  pausedAt: null,
  decidedAt: null,
  fulfilledAt: null,
  reviewLate: null,
  fulfillLate: null,
  title: 'VPN',
  description: 'Need VPN',
  category: 'IT_ACCESS',
  priority: 'MEDIUM',
  status: 'OPEN',
  createdBy: 'e1',
  assigneeId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('TicketsService', () => {
  const update = vi.fn();
  const tx = { update: vi.fn(() => ({ set: () => ({ where: update }) })) };
  const db = {
    transaction: vi.fn((fn: (t: unknown) => Promise<void>) => fn(tx)),
    select: vi.fn(),
    insert: vi.fn(),
  };
  const audit = { record: vi.fn() };
  const users = { findById: vi.fn() };
  const stats = { invalidate: vi.fn() };
  const service = new TicketsService(
    db as never,
    audit as never,
    users as never,
    stats as never,
  );

  const found = (t: Ticket) =>
    vi.spyOn(service, 'findAccessible').mockResolvedValue(t);

  beforeEach(() => {
    vi.clearAllMocks();
    update.mockResolvedValue([{ affectedRows: 1 }]);
  });

  describe('findAccessible', () => {
    const selectRows = (rows: Ticket[]) =>
      db.select.mockReturnValue({
        from: () => ({ where: () => ({ limit: () => Promise.resolve(rows) }) }),
      });

    it('hides other employees tickets behind a 404', async () => {
      selectRows([ticket({ createdBy: 'someone-else' })]);
      await expect(
        service.findAccessible(employee, 't1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('lets staff read any ticket', async () => {
      selectRows([ticket({ createdBy: 'someone-else' })]);
      await expect(
        service.findAccessible(manager, 't1'),
      ).resolves.toMatchObject({
        id: 't1',
      });
    });
  });

  describe('changeStatus', () => {
    it('rejects invalid transitions before touching the database', async () => {
      found(ticket({ status: 'APPROVED' }));
      await expect(
        service.changeStatus(manager, 't1', 'OPEN'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(db.transaction).not.toHaveBeenCalled();
    });

    it('updates and audits inside one transaction', async () => {
      const spy = found(ticket());
      await service.changeStatus(manager, 't1', 'IN_REVIEW');
      expect(stats.invalidate).toHaveBeenCalledOnce();
      expect(audit.record).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          action: 'TICKET_STATUS_CHANGED',
          previousState: { status: 'OPEN' },
          newState: { status: 'IN_REVIEW' },
        }),
      );
      spy.mockRestore();
    });

    it.each(['APPROVED', 'REJECTED'] as const)(
      'forbids staff from deciding (%s) their own ticket',
      async (to) => {
        found(ticket({ createdBy: manager.id }));
        await expect(
          service.changeStatus(manager, 't1', to),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(db.transaction).not.toHaveBeenCalled();
      },
    );

    it('lets staff move their own ticket to IN_REVIEW', async () => {
      found(ticket({ createdBy: manager.id }));
      await service.changeStatus(manager, 't1', 'IN_REVIEW');
      expect(audit.record).toHaveBeenCalledOnce();
    });

    it('fails with 409 when another writer changed the status first', async () => {
      found(ticket());
      update.mockResolvedValue([{ affectedRows: 0 }]);
      await expect(
        service.changeStatus(manager, 't1', 'APPROVED'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(audit.record).not.toHaveBeenCalled();
      expect(stats.invalidate).not.toHaveBeenCalled();
    });

    it('does not invalidate the stats cache when the audit write fails', async () => {
      found(ticket());
      audit.record.mockRejectedValueOnce(new Error('audit down'));
      await expect(
        service.changeStatus(manager, 't1', 'APPROVED'),
      ).rejects.toThrow('audit down');
      expect(stats.invalidate).not.toHaveBeenCalled();
    });
  });

  describe('resubmit', () => {
    it('is limited to the ticket creator', async () => {
      found(ticket({ status: 'REJECTED', createdBy: 'someone-else' }));
      await expect(
        service.resubmit(manager, 't1', { title: 'new' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('is limited to rejected tickets', async () => {
      found(ticket({ status: 'OPEN' }));
      await expect(
        service.resubmit(employee, 't1', { title: 'new' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('requires an actual change', async () => {
      found(ticket({ status: 'REJECTED' }));
      await expect(
        service.resubmit(employee, 't1', { title: 'VPN' }),
      ).rejects.toThrow('at least one field');
    });

    it('records only the changed fields', async () => {
      found(ticket({ status: 'REJECTED' }));
      await service.resubmit(employee, 't1', {
        title: 'VPN',
        priority: 'HIGH',
      });
      expect(audit.record).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          previousState: { status: 'REJECTED', priority: 'MEDIUM' },
          newState: { priority: 'HIGH', status: 'OPEN' },
        }),
      );
    });
  });

  describe('assign', () => {
    it('rejects tickets that are already decided', async () => {
      found(ticket({ status: 'APPROVED' }));
      await expect(service.assign(manager, 't1', 'm2')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('requires a manager or admin assignee', async () => {
      found(ticket());
      users.findById.mockResolvedValue({ id: 'e2', role: 'employee' });
      await expect(service.assign(manager, 't1', 'e2')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('does nothing when the assignee is unchanged', async () => {
      found(ticket({ assigneeId: 'm2' }));
      users.findById.mockResolvedValue({ id: 'm2', role: 'manager' });
      await service.assign(manager, 't1', 'm2');
      expect(db.transaction).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('inserts, audits and invalidates stats, then returns the ticket', async () => {
      const insertValues = vi.fn();
      const txWithInsert = {
        insert: vi.fn(() => ({ values: insertValues })),
        select: vi.fn(() => queryResult([ticket()])),
      };
      db.transaction.mockImplementationOnce(
        (fn: (t: unknown) => Promise<void>) => fn(txWithInsert),
      );
      const spy = found(ticket());

      await service.create(employee, {
        title: 'VPN',
        description: 'Need VPN',
        category: 'IT_ACCESS',
      });

      expect(insertValues).toHaveBeenCalledWith(
        expect.objectContaining({ createdBy: 'e1', title: 'VPN' }),
      );
      expect(audit.record).toHaveBeenCalledWith(
        txWithInsert,
        expect.objectContaining({
          action: 'TICKET_CREATED',
          actorId: 'e1',
          newState: expect.objectContaining({ status: 'OPEN' }),
        }),
      );
      expect(stats.invalidate).toHaveBeenCalledOnce();
      spy.mockRestore();
    });
  });

  describe('list', () => {
    const query = { page: 2, limit: 10 } as never;

    it('returns a page with metadata', async () => {
      db.select
        .mockReturnValueOnce(queryResult([ticket()]))
        .mockReturnValueOnce(queryResult([{ total: 11 }]));
      const result = await service.list(manager, query);
      expect(result.meta).toEqual({ page: 2, limit: 10, total: 11 });
      expect(result.data).toHaveLength(1);
    });

    it('applies an offset derived from page and limit', async () => {
      const rows = queryResult([]);
      db.select
        .mockReturnValueOnce(rows)
        .mockReturnValueOnce(queryResult([{ total: 0 }]));
      await service.list(employee, query);
      expect(rows.calls).toEqual([
        'from',
        'where',
        'orderBy',
        'limit',
        'offset',
      ]);
    });
  });

  describe('assign', () => {
    it('assigns a manager and audits the previous assignee', async () => {
      found(ticket({ assigneeId: 'old' }));
      users.findById.mockResolvedValue({ id: 'm2', role: 'admin' });
      await service.assign(manager, 't1', 'm2');
      expect(audit.record).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          action: 'TICKET_ASSIGNED',
          previousState: { assigneeId: 'old' },
          newState: { assigneeId: 'm2' },
        }),
      );
    });
  });

  describe('related data', () => {
    it('checks access before returning the audit trail', async () => {
      vi.spyOn(service, 'findAccessible').mockRejectedValue(
        new NotFoundException(),
      );
      await expect(
        service.getAuditTrail(employee, 't1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('stores comments under the actor after the access check', async () => {
      found(ticket());
      const values = vi.fn();
      db.insert.mockReturnValue({ values });
      db.transaction.mockImplementationOnce((fn) => fn(db));
      const comment = await service.addComment(employee, 't1', { body: 'hi' });
      expect(comment).toMatchObject({
        ticketId: 't1',
        authorId: 'e1',
        body: 'hi',
      });
      expect(values).toHaveBeenCalledOnce();
    });

    it('lists comments for an accessible ticket', async () => {
      found(ticket());
      const rows = [{ id: 'c1' }];
      db.select.mockReturnValueOnce(queryResult(rows));
      await expect(service.listComments(employee, 't1')).resolves.toEqual(rows);
    });
  });
});
