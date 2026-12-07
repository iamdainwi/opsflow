// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE } from '@/lib/server/config';
import { POST } from './route';

describe('POST /api/auth/logout', () => {
  it('expires the session cookie', async () => {
    const response = await POST();
    expect(response.status).toBe(204);
    expect(response.cookies.get(SESSION_COOKIE)?.maxAge).toBe(0);
  });
});
