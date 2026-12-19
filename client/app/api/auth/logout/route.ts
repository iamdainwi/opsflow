import { callApi } from '@/lib/server/upstream';
import { getSessionToken } from '@/lib/server/session';
import { type NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/server/session';

export async function POST(request?: NextRequest) {
  if (request && getSessionToken(request)) {
    const res = await callApi(request, {
      method: 'DELETE',
      path: '/account/sessions/current',
      token: getSessionToken(request),
    });
    if (res?.status === 403)
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
  }
  const response = new NextResponse(null, { status: 204 });
  clearSessionCookie(response);
  return response;
}
