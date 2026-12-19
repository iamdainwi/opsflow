import type { Role } from '../database/index.js';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  sid?: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
  sid?: string;
}
