import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE } from '@/lib/server/config';

const AUTH_PAGES = [
  '/login',
  '/register',
  '/setup',
  '/forgot',
  '/reset',
  '/invite',
  '/enroll',
];

// Optimistic check only: it keeps signed-out visitors off app pages. The API
// remains the authority on whether a token is valid and what it may do.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  if (pathname === '/enroll' || pathname === '/about')
    return NextResponse.next();
  const isAuthPage = AUTH_PAGES.includes(pathname);

  if (!hasSession && !isAuthPage) {
    const url = new URL('/login', request.url);
    if (pathname !== '/') url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }
  if (hasSession && (isAuthPage || pathname === '/')) {
    return NextResponse.redirect(new URL('/tickets', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
