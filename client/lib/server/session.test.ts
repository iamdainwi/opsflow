// @vitest-environment node
import { NextRequest, NextResponse } from 'next/server';
import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE } from './config';
import {
  clearSessionCookie,
  getSessionToken,
  setSessionCookie,
} from './session';

const jwtExpiringIn = (seconds: number) => {
  const payload = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds }),
  ).toString('base64url');
  return `header.${payload}.sig`;
};

const cookieOf = (response: NextResponse) =>
  response.cookies.get(SESSION_COOKIE)!;

describe('session cookie', () => {
  it('is httpOnly, lax and lives as long as the JWT', () => {
    const response = NextResponse.json({});
    setSessionCookie(
      new NextRequest('http://localhost/api/auth/login'),
      response,
      jwtExpiringIn(1800),
    );

    const cookie = cookieOf(response);
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe('lax');
    expect(cookie.path).toBe('/');
    expect(cookie.maxAge).toBeGreaterThan(1790);
    expect(cookie.maxAge).toBeLessThanOrEqual(1800);
  });

  it('falls back to one hour when the token has no readable expiry', () => {
    const response = NextResponse.json({});
    setSessionCookie(
      new NextRequest('http://localhost/x'),
      response,
      'not-a-jwt',
    );
    expect(cookieOf(response).maxAge).toBe(3600);
  });

  it('is Secure only over HTTPS, including behind a TLS-terminating proxy', () => {
    const secureFor = (request: NextRequest) => {
      const response = NextResponse.json({});
      setSessionCookie(request, response, jwtExpiringIn(60));
      return cookieOf(response).secure;
    };
    expect(secureFor(new NextRequest('http://localhost/x'))).toBeFalsy();
    expect(secureFor(new NextRequest('https://app.test/x'))).toBe(true);
    expect(
      secureFor(
        new NextRequest('http://internal/x', {
          headers: { 'x-forwarded-proto': 'https' },
        }),
      ),
    ).toBe(true);
  });

  it('is cleared by expiring it', () => {
    const response = NextResponse.json({});
    clearSessionCookie(response);
    expect(cookieOf(response).maxAge).toBe(0);
    expect(cookieOf(response).value).toBe('');
  });

  it('is read from the request', () => {
    const request = new NextRequest('http://localhost/x', {
      headers: { cookie: `${SESSION_COOKIE}=abc` },
    });
    expect(getSessionToken(request)).toBe('abc');
    expect(
      getSessionToken(new NextRequest('http://localhost/x')),
    ).toBeUndefined();
  });
});
