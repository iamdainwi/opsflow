import 'server-only';
import type { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE } from './config';

const FALLBACK_MAX_AGE = 60 * 60;

// Align the cookie lifetime with the JWT's own expiry.
function secondsUntilExpiry(token: string): number {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString('utf8'),
    ) as { exp?: number };
    if (payload.exp) {
      return Math.max(1, payload.exp - Math.floor(Date.now() / 1000));
    }
  } catch {
    // fall through to the default
  }
  return FALLBACK_MAX_AGE;
}

export const getSessionToken = (request: NextRequest) =>
  request.cookies.get(SESSION_COOKIE)?.value;

export function setSessionCookie(
  request: NextRequest,
  response: NextResponse,
  token: string,
) {
  const https =
    request.nextUrl.protocol === 'https:' ||
    request.headers.get('x-forwarded-proto') === 'https';

  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: https,
    path: '/',
    maxAge: secondsUntilExpiry(token),
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0 });
}
