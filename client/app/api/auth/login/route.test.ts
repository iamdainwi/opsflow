// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SESSION_COOKIE } from '@/lib/server/config';
import { POST } from './route';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const jwt = `h.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.s`;
const loginRequest = (body: object, headers: Record<string, string> = {}) =>
  new NextRequest('http://localhost/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(body),
    headers,
  });
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

afterEach(() => fetchMock.mockReset());

describe('POST /api/auth/login', () => {
  it('stores the token in an httpOnly cookie and never returns it', async () => {
    const user = { id: '1', name: 'Ada', email: 'a@x.test', role: 'employee' };
    fetchMock.mockResolvedValue(json(200, { accessToken: jwt, user }));

    const response = await POST(
      loginRequest({ email: 'a@x.test', password: 'pw' }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ user });
    const cookie = response.cookies.get(SESSION_COOKIE)!;
    expect(cookie.value).toBe(jwt);
    expect(cookie.httpOnly).toBe(true);
  });

  it('forwards the credentials and the client IP to the API', async () => {
    fetchMock.mockResolvedValue(json(200, { accessToken: jwt, user: {} }));
    await POST(
      loginRequest(
        { email: 'a@x.test', password: 'pw' },
        { 'x-forwarded-for': '203.0.113.9' },
      ),
    );

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/auth\/login$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({
      email: 'a@x.test',
      password: 'pw',
    });
    expect(init.headers['X-Forwarded-For']).toBe('203.0.113.9');
    expect(init.headers.Authorization).toBeUndefined();
  });

  it('relays failures without setting a cookie', async () => {
    fetchMock.mockResolvedValue(
      json(401, { statusCode: 401, message: 'Invalid credentials' }),
    );
    const response = await POST(
      loginRequest({ email: 'a@x.test', password: 'bad' }),
    );

    expect(response.status).toBe(401);
    expect((await response.json()).message).toBe('Invalid credentials');
    expect(response.cookies.get(SESSION_COOKIE)).toBeUndefined();
  });

  it('keeps Retry-After when rate limited', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ statusCode: 429 }), {
        status: 429,
        headers: { 'retry-after': '42' },
      }),
    );
    const response = await POST(
      loginRequest({ email: 'a@x.test', password: 'x' }),
    );
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('42');
  });

  it('answers 502 when the API is unreachable', async () => {
    fetchMock.mockRejectedValue(new Error('ECONNREFUSED'));
    const response = await POST(
      loginRequest({ email: 'a@x.test', password: 'x' }),
    );
    expect(response.status).toBe(502);
  });
});
