import { vi } from 'vitest';

// Shared mock fns used by the module mocks in ./module-mocks.
export const mocks = {
  router: { replace: vi.fn(), push: vi.fn(), refresh: vi.fn() },
  search: { current: '' },
  pathname: { current: '/tickets' },
  authApi: { login: vi.fn(), register: vi.fn(), logout: vi.fn() },
  usersApi: { me: vi.fn(), list: vi.fn(), updateRole: vi.fn() },
  ticketsApi: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    changeStatus: vi.fn(),
    assign: vi.fn(),
    resubmit: vi.fn(),
    audit: vi.fn(),
    comments: vi.fn(),
    addComment: vi.fn(),
    stats: vi.fn(),
  },
};
