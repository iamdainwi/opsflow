import { ConflictException, NotFoundException } from '@nestjs/common';
import { queryResult } from '../../test/helpers/query-mock.js';
import { UsersService } from './users.service.js';

const selectChain = (rows: unknown[]) => ({
  from: () => ({ where: () => ({ limit: () => Promise.resolve(rows) }) }),
});

describe('UsersService', () => {
  const values = vi.fn();
  const where = vi.fn();
  const db = {
    delete: () => ({ where: vi.fn() }),
    insert: vi.fn(() => ({ values })),
    select: vi.fn(),
    update: vi.fn(() => ({ set: () => ({ where }) })),
    transaction: vi.fn((fn: (tx: unknown) => Promise<void>) => fn(db)),
  };
  const audit = { record: vi.fn() };
  const service = new UsersService(db as never, audit as never);
  const input = { name: 'Ada', email: 'a@x.com', password: 'hash' };

  beforeEach(() => {
    vi.clearAllMocks();
    const locked = { for: async () => [{ roles: 'admin' }] };
    db.select.mockReturnValue({
      from: () => ({ ...locked, where: () => locked }),
    });
  });

  it('creates users with the employee role', async () => {
    values.mockResolvedValue(undefined);
    const user = await service.create(input);
    expect(user).toMatchObject({
      name: 'Ada',
      email: 'a@x.com',
      role: 'employee',
    });
    expect(user).not.toHaveProperty('password');
  });

  it('maps duplicate-key errors to 409', async () => {
    values.mockRejectedValue({ cause: { code: 'ER_DUP_ENTRY' } });
    await expect(service.create(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rethrows unexpected insert errors', async () => {
    const boom = new Error('connection lost');
    values.mockRejectedValue(boom);
    await expect(service.create(input)).rejects.toBe(boom);
  });

  it('throws NotFound when updating the role of a missing user', async () => {
    db.select.mockReturnValue(selectChain([]));
    await expect(
      service.updateRole('actor', 'missing', 'admin'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.update).not.toHaveBeenCalled();
  });

  it('updates the role and audits it in the same transaction', async () => {
    where.mockResolvedValue(undefined);
    db.select.mockReturnValueOnce(selectChain([{ id: '1', role: 'employee' }]));

    await expect(
      service.updateRole('actor', '1', 'manager'),
    ).resolves.toMatchObject({ role: 'manager' });
    expect(audit.record).toHaveBeenCalledWith(
      db,
      expect.objectContaining({
        actorId: 'actor',
        action: 'USER_ROLE_CHANGED',
        previousState: { userId: '1', role: 'employee' },
        newState: { userId: '1', role: 'manager' },
      }),
    );
  });

  it('propagates audit failures so the transaction aborts', async () => {
    where.mockResolvedValue(undefined);
    db.select.mockReturnValueOnce(selectChain([{ id: '1', role: 'employee' }]));
    audit.record.mockRejectedValueOnce(new Error('audit down'));

    await expect(service.updateRole('actor', '1', 'manager')).rejects.toThrow(
      'audit down',
    );
  });

  it('skips the write and audit when the role is unchanged', async () => {
    db.select.mockReturnValueOnce(selectChain([{ id: '1', role: 'admin' }]));
    await service.updateRole('actor', '1', 'admin');
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it('lists users and looks them up by email with the password hash', async () => {
    db.select
      .mockReturnValueOnce(queryResult([{ id: '1' }]))
      .mockReturnValueOnce(selectChain([{ id: '1', password: 'hash' }]));
    await expect(service.findAll()).resolves.toEqual([{ id: '1' }]);
    await expect(
      service.findByEmailWithPassword('a@x.com'),
    ).resolves.toMatchObject({
      password: 'hash',
    });
  });

  it('getById returns the user or throws NotFound', async () => {
    db.select
      .mockReturnValueOnce(selectChain([{ id: '1' }]))
      .mockReturnValueOnce(selectChain([]));
    await expect(service.getById('1')).resolves.toEqual({ id: '1' });
    await expect(service.getById('2')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
