import { NextResponse, type NextRequest } from 'next/server';
import { getSessionToken } from '@/lib/server/session';
import { callApi, relay, unavailable } from '@/lib/server/upstream';

// Only these upstream routes are reachable through the proxy. Login and logout
// have their own handlers because they manage the session cookie.
const ALLOWED = [
  /^account(\/|$)/,
  /^users(\/|$)/,
  /^tickets(\/|$)/,
  /^auth\/register$/,
];

async function proxy(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const segments = (await params).path;
  if (segments.some((p) => p.includes('/')))
    return NextResponse.json({ message: 'Invalid path' }, { status: 400 });
  const path = segments.join('/');
  if (
    !path.split('/').every((part) => /^[a-zA-Z0-9_-]+$/.test(part)) ||
    !ALLOWED.some((rule) => rule.test(path))
  ) {
    return NextResponse.json(
      { statusCode: 404, message: 'Not found' },
      { status: 404 },
    );
  }

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  const upstream = await callApi(request, {
    method: request.method,
    path: `/${path}`,
    search: request.nextUrl.search,
    body: hasBody ? await request.text() : undefined,
    token: getSessionToken(request),
  });
  return upstream ? relay(request, upstream) : unavailable();
}

export {
  proxy as GET,
  proxy as POST,
  proxy as PATCH,
  proxy as PUT,
  proxy as DELETE,
};
