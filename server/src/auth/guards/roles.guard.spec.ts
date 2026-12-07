import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard.js';

const contextFor = (user?: { role: string }) =>
  ({
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

describe('RolesGuard', () => {
  const reflector = { getAllAndOverride: vi.fn() };
  const guard = new RolesGuard(reflector as unknown as Reflector);

  it('allows routes without role metadata', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(contextFor({ role: 'employee' }))).toBe(true);
  });

  it('allows a user holding a required role', () => {
    reflector.getAllAndOverride.mockReturnValue(['manager', 'admin']);
    expect(guard.canActivate(contextFor({ role: 'admin' }))).toBe(true);
  });

  it('denies a user without a required role', () => {
    reflector.getAllAndOverride.mockReturnValue(['manager', 'admin']);
    expect(guard.canActivate(contextFor({ role: 'employee' }))).toBe(false);
  });

  it('denies when no user is attached', () => {
    reflector.getAllAndOverride.mockReturnValue(['admin']);
    expect(guard.canActivate(contextFor(undefined))).toBe(false);
  });
});
