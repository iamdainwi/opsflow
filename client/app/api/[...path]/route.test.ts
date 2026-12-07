// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SESSION_COOKIE } from '@/lib/server/config';
import { DELETE, GET, PATCH, POST } from './route';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const call = (
  handler: typeof GET,
  path: string,
  init: {
    method?: string;
    body?: object;
    token?: string;
    headers?: Record<string, string>;
  } = {},
) => {
  // Like Next, route params never include the query string.
  const segments = new URL(path, 'http://localhost').pathname
    .split('/')
    .filter(Boolean)
    .slice(1);
  const request = new NextRequest(`http://localhost${path}`, {
    method: init.method ?? 'GET',
    body: init.body ? JSON.stringify(init.body) : undefined,
    headers: {
      ...(init.token ? { cookie: `${SESSION_COOKIE}=${init.token}` } : {}),
      ...init.headers,
    },
  });
  return handler(request, { params: Promise.resolve({ path: segments }) });
};
const ok = (body: unknown = {}, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

afterEach(() => fetchMock.mockReset());

describe('API proxy', () => {
  it('attaches the cookie token as a bearer header and keeps the query string', async () => {
    fetchMock.mockResolvedValue(ok({ data: [] }));
    const response = await call(GET, '/api/tickets?page=2&status=OPEN', {
      token: 'jwt-123',
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/tickets\?page=2&status=OPEN$/);
    expect(init.headers.Authorization).toBe('Bearer jwt-123');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [] });
  });

  it('forwards JSON bodies and methods', async () => {
    fetchMock.mockResolvedValue(ok({ id: '1' }, 201));
    const response = await call(POST, '/api/tickets', {
      method: 'POST',
      body: { title: 'x' },
      token: 't',
    });
    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ title: 'x' });
    expect(response.status).toBe(201);

    fetchMock.mockResolvedValue(ok({}));
    await call(PATCH, '/api/tickets/abc/status', {
      method: 'PATCH',
      body: { status: 'APPROVED' },
      token: 't',
    });
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/tickets\/abc\/status$/);
  });

  it('forwards the client IP', async () => {
    fetchMock.mockResolvedValue(ok());
    await call(GET, '/api/users/me', {
      token: 't',
      headers: { 'x-forwarded-for': '198.51.100.7' },
    });
    expect(fetchMock.mock.calls[0][1].headers['X-Forwarded-For']).toBe(
      '198.51.100.7',
    );
  });

  it.each([
    '/api/health',
    '/api/auth/login',
    '/api/auth/anything',
    '/api/docs',
    '/api/usersx',
    '/api/admin',
  ])('refuses %s without contacting the API', async (path) => {
    const response = await call(GET, path, { token: 't' });
    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('allows public registration without a token', async () => {
    fetchMock.mockResolvedValue(ok({ id: '1' }, 201));
    const response = await call(POST, '/api/auth/register', {
      method: 'POST',
      body: { name: 'A', email: 'a@x.test', password: 'password1' },
    });
    expect(response.status).toBe(201);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('ends the session when the API rejects the token', async () => {
    fetchMock.mockResolvedValue(ok({ message: 'Unauthorized' }, 401));
    const response = await call(GET, '/api/users/me', { token: 'expired' });
    expect(response.status).toBe(401);
    expect(response.cookies.get(SESSION_COOKIE)?.maxAge).toBe(0);
  });

  it('does not touch cookies on a 401 for a request without a session', async () => {
    fetchMock.mockResolvedValue(ok({}, 401));
    const response = await call(GET, '/api/users/me');
    expect(response.cookies.get(SESSION_COOKIE)).toBeUndefined();
  });

  it('relays errors untouched and returns 502 when the API is down', async () => {
    fetchMock.mockResolvedValueOnce(ok({ message: 'Forbidden resource' }, 403));
    const forbidden = await call(GET, '/api/tickets/stats', { token: 't' });
    expect(forbidden.status).toBe(403);

    fetchMock.mockRejectedValueOnce(new Error('timeout'));
    const down = await call(DELETE, '/api/tickets/1', {
      method: 'DELETE',
      token: 't',
    });
    expect(down.status).toBe(502);
  });

  it('passes 204 responses through without a body', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const response = await call(DELETE, '/api/tickets/1', {
      method: 'DELETE',
      token: 't',
    });
    expect(response.status).toBe(204);
  });
});
