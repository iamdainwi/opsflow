import type { Ticket, User } from '@/api';

export const employee: User = {
  id: 'u-emp',
  name: 'Eve Employee',
  email: 'eve@x.test',
  role: 'employee',
};
export const manager: User = {
  id: 'u-mgr',
  name: 'Max Manager',
  email: 'max@x.test',
  role: 'manager',
};
export const admin: User = {
  id: 'u-adm',
  name: 'Ada Admin',
  email: 'ada@x.test',
  role: 'admin',
};

export const makeTicket = (overrides: Partial<Ticket> = {}): Ticket => ({
  id: 't-1',
  title: 'VPN access',
  description: 'Need VPN',
  category: 'IT_ACCESS',
  priority: 'MEDIUM',
  status: 'OPEN',
  createdBy: employee.id,
  assigneeId: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  ...overrides,
});
