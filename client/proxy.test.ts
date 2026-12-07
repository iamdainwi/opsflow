// @vitest-environment node
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE } from '@/lib/server/config';
import { proxy } from './proxy';

const visit = (path: string, signedIn: boolean) =>
  proxy(
    new NextRequest(`http://localhost${path}`, {
      headers: signedIn ? { cookie: `${SESSION_COOKIE}=jwt` } : {},
    }),
  );
const location = (response: Response) => response.headers.get('location');

describe('route protection', () => {
  it('sends signed-out visitors to login and remembers where they were going', () => {
    const response = visit('/tickets/abc?tab=history', false);
    expect(response.status).toBe(307);
    expect(location(response)).toBe(
      'http://localhost/login?next=%2Ftickets%2Fabc%3Ftab%3Dhistory',
    );
  });

  it('does not add a next param for the root', () => {
    expect(location(visit('/', false))).toBe('http://localhost/login');
  });

  it('lets signed-out visitors reach the auth pages', () => {
    expect(visit('/login', false).headers.get('location')).toBeNull();
    expect(visit('/register', false).headers.get('location')).toBeNull();
  });

  it('keeps signed-in users away from the auth pages and the root', () => {
    expect(location(visit('/login', true))).toBe('http://localhost/tickets');
    expect(location(visit('/register', true))).toBe('http://localhost/tickets');
    expect(location(visit('/', true))).toBe('http://localhost/tickets');
  });

  it('lets signed-in users through to app pages', () => {
    expect(visit('/dashboard', true).headers.get('location')).toBeNull();
  });
});
