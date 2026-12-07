import type { Role } from '../database/index.js';

export const STAFF_ROLES: Role[] = ['manager', 'admin'];

export const isStaff = (role: Role) => STAFF_ROLES.includes(role);
