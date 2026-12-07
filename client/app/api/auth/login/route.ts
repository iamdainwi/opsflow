import { NextResponse, type NextRequest } from 'next/server';
import { setSessionCookie } from '@/lib/server/session';
import { callApi, relay, unavailable } from '@/lib/server/upstream';

interface LoginResponse {
  accessToken: string;
  user: unknown;
}

export async function POST(request: NextRequest) {
  const upstream = await callApi(request, {
    method: 'POST',
    path: '/auth/login',
    body: await request.text(),
  });
  if (!upstream) return unavailable();
  if (!upstream.ok) return relay(request, upstream);

  const { accessToken, user } = (await upstream.json()) as LoginResponse;
  const response = NextResponse.json({ user });
  setSessionCookie(request, response, accessToken);
  return response;
}
