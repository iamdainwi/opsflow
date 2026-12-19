import { TOTP } from 'otpauth';
import { queryResult } from '../../test/helpers/query-mock.js';
import { UsersService } from './users.service.js';
import { digest, seal } from '../auth/secrets.js';
const db = {
  select: vi.fn(),
  insert: vi.fn(() => queryResult([])),
  update: vi.fn(() => queryResult([])),
  transaction: (fn: (t: unknown) => unknown) => fn(db),
};
const service = new UsersService(db as never, {} as never);
const staff = { id: 'a', roles: 'admin', password: 'hash' };
const row = (user: object) =>
  db.select.mockReturnValueOnce(queryResult([user]));
beforeEach(() => vi.clearAllMocks());
it('rejects disabled accounts, stale passwords and missing second factor', async () => {
  for (const u of [
    { ...staff, suspended: true },
    { ...staff, password: 'changed' },
    staff,
  ]) {
    row(u);
    if (u === staff) row({ id: 1 });
    await expect(service.openSession('a', 'hash')).rejects.toThrow();
  }
  expect(db.insert).not.toHaveBeenCalled();
});
it('creates and validates an active session', async () => {
  row({ ...staff, roles: 'employee' });
  const sid = await service.openSession('a', 'hash');
  row(staff);
  await expect(service.fromSession('a', sid)).resolves.toEqual(staff);
  await expect(service.fromSession('a')).resolves.toBeUndefined();
});
it('checks TOTP, prevents code reuse and consumes recovery codes', async () => {
  const otp = new TOTP();
  const user = {
    ...staff,
    mfa: seal(otp.secret.base32),
    recovery: [digest('backup')],
  };
  row(user);
  await service.openSession('a', 'hash', otp.generate());
  row({ ...user, lastOtp: otp.counter() + 1 });
  await expect(
    service.openSession('a', 'hash', otp.generate()),
  ).rejects.toThrow();
  row(user);
  await service.openSession('a', 'hash', 'backup');
  row(user);
  await expect(service.openSession('a', 'hash')).rejects.toThrow();
  expect(db.insert).toHaveBeenCalledTimes(2);
});
