export const ROLES = ['employee', 'manager', 'admin'] as const;
export const TICKET_STATUSES = [
  'OPEN',
  'IN_REVIEW',
  'APPROVED',
  'REJECTED',
  'CLOSED',
  'CHANGES_REQUESTED',
  'IN_FULFILLMENT',
  'FULFILLED',
  'CANCELLED',
] as const;
export const TICKET_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export const TICKET_CATEGORIES = [
  'IT_ACCESS',
  'INFRASTRUCTURE',
  'PROCUREMENT',
] as const;
export const AUDIT_ACTIONS = [
  'TICKET_CREATED',
  'TICKET_ASSIGNED',
  'TICKET_STATUS_CHANGED',
  'TICKET_RESUBMITTED',
  'USER_ROLE_CHANGED',
  'ACCOUNT_CHANGED',
  'POLICY_CHANGED',
  'COMMENT_ADDED',
  'ATTACHMENT_ADDED',
  'ATTACHMENT_REMOVED',
] as const;

export type Role = (typeof ROLES)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const STAFF_ROLES: readonly Role[] = ['manager', 'admin'];
export const isStaff = (role: Role) => STAFF_ROLES.includes(role);
