import { vi } from 'vitest';
import { mocks } from './mocks';

// Import this file at the top of a test to stub the router and the API layer.
vi.mock('next/navigation', () => ({
  useRouter: () => mocks.router,
  usePathname: () => mocks.pathname.current,
  useSearchParams: () => new URLSearchParams(mocks.search.current),
}));

vi.mock('@/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api')>()),
  authApi: mocks.authApi,
  usersApi: mocks.usersApi,
  ticketsApi: mocks.ticketsApi,
}));

export { mocks };
