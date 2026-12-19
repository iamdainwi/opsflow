import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { API_URL } from './config';
import { clearSessionCookie, getSessionToken } from './session';

const UPSTREAM_TIMEOUT_MS = 15_000;

interface UpstreamInit {
  method: string;
  path: string;
  search?: string;
  body?: string;
  token?: string;
}

export async function callApi(request: NextRequest, init: UpstreamInit) {
  const origin = request.headers.get('origin');
  if (
    init.method !== 'GET' &&
    ((origin &&
      origin !== (process.env.PUBLIC_URL || request.nextUrl.origin)) ||
      request.headers.get('sec-fetch-site') === 'cross-site')
  )
    return Response.json(
      { message: 'Invalid request origin' },
      { status: 403 },
    );
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  // Lets the API rate-limit real clients instead of this server (set TRUST_PROXY_HOPS=1 on the API).
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) headers['X-Forwarded-For'] = forwardedFor;

  try {
    return await fetch(`${API_URL}${init.path}${init.search ?? ''}`, {
      method: init.method,
      headers,
      body: init.body,
      cache: 'no-store',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
}

export const unavailable = () =>
  NextResponse.json(
    {
      statusCode: 502,
      timestamp: new Date().toISOString(),
      message: 'The service is temporarily unavailable. Please try again.',
    },
    { status: 502 },
  );

// Relays the API's status and body unchanged; a 401 for a request that carried a token ends the session.
export async function relay(request: NextRequest, upstream: Response) {
  const body = upstream.status === 204 ? null : await upstream.text();
  const response = new NextResponse(body, {
    status: upstream.status,
    headers: {
      'Cache-Control': 'private, no-store',
      ...(upstream.headers.has('x-request-id')
        ? { 'X-Request-ID': upstream.headers.get('x-request-id')! }
        : {}),
      'Content-Type':
        upstream.headers.get('content-type') ?? 'application/json',
      ...(upstream.headers.get('retry-after')
        ? { 'Retry-After': upstream.headers.get('retry-after')! }
        : {}),
    },
  });
  if (upstream.status === 401 && getSessionToken(request)) {
    clearSessionCookie(response);
  }
  return response;
}
