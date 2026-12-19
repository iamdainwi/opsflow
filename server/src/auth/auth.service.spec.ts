import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';
import type { UsersService } from '../users/users.service.js';

describe('AuthService', () => {
  const users = {
    openSession: vi.fn().mockResolvedValue('session'),
    create: vi.fn(),
    findByEmailWithPassword: vi.fn(),
  };
  const jwt = { signAsync: vi.fn().mockResolvedValue('signed-token') };
  const config = { get: vi.fn().mockReturnValue(10) };
  let service: AuthService;

  beforeEach(async () => {
    vi.clearAllMocks();
    service = new AuthService(
      users as unknown as UsersService,
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
    );
    await service.onModuleInit();
  });

  it('hashes the password before persisting it', async () => {
    users.create.mockResolvedValue({ id: '1' });
    await service.register({
      name: 'Ada',
      email: 'a@x.com',
      password: 'secret-pass',
    });

    const saved = users.create.mock.calls[0][0];
    expect(saved.password).not.toBe('secret-pass');
    expect(await bcrypt.compare('secret-pass', saved.password)).toBe(true);
  });

  it('returns a token and public user on valid credentials', async () => {
    const password = await bcrypt.hash('secret-pass', 10);
    users.findByEmailWithPassword.mockResolvedValue({
      id: '1',
      name: 'Ada',
      email: 'a@x.com',
      role: 'manager',
      password,
    });

    const result = await service.login({
      email: 'a@x.com',
      password: 'secret-pass',
    });

    expect(result).toEqual({
      accessToken: 'signed-token',
      user: { id: '1', name: 'Ada', email: 'a@x.com', role: 'manager' },
    });
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sid: 'session',
      sub: '1',
      email: 'a@x.com',
      role: 'manager',
    });
  });

  it('rejects a wrong password', async () => {
    users.findByEmailWithPassword.mockResolvedValue({
      id: '1',
      email: 'a@x.com',
      role: 'employee',
      password: await bcrypt.hash('right-pass', 10),
    });
    await expect(
      service.login({ email: 'a@x.com', password: 'wrong-pass' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('rejects an unknown email with the same error', async () => {
    users.findByEmailWithPassword.mockResolvedValue(undefined);
    await expect(
      service.login({ email: 'none@x.com', password: 'whatever1' }),
    ).rejects.toThrow('Invalid credentials');
  });
});
