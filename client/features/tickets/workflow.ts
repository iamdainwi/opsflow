import type { Role, Ticket, TicketStatus, User } from '@/api';
import { isStaff } from '@/api';

// Mirrors the API's state machine so the UI only offers valid actions.
// The API remains the authority and rejects anything else.
const STAFF_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  OPEN: ['IN_REVIEW', 'APPROVED', 'REJECTED'],
  IN_REVIEW: ['APPROVED', 'REJECTED'],
  APPROVED: ['CLOSED'],
  REJECTED: ['CLOSED'],
  CLOSED: [],
  IN_FULFILLMENT: [],
  FULFILLED: [],
  CANCELLED: [],
  CHANGES_REQUESTED: [],
};

export const TRANSITION_LABEL: Record<TicketStatus, string> = {
  OPEN: 'Reopen',
  IN_REVIEW: 'Start review',
  APPROVED: 'Approve',
  REJECTED: 'Reject',
  CLOSED: 'Close ticket',
  IN_FULFILLMENT: 'Start fulfillment',
  FULFILLED: 'Mark fulfilled',
  CHANGES_REQUESTED: 'Request changes',
  CANCELLED: 'Cancel request',
};

export function availableTransitions(
  ticket: Ticket,
  user: Pick<User, 'id' | 'role'>,
) {
  if (!isStaff(user.role)) return [];
  const own = ticket.createdBy === user.id;
  return STAFF_TRANSITIONS[ticket.status].filter(
    (to) => !(own && (to === 'APPROVED' || to === 'REJECTED')),
  );
}

export const canAssign = (ticket: Ticket, role: Role) =>
  isStaff(role) && (ticket.status === 'OPEN' || ticket.status === 'IN_REVIEW');

export const canResubmit = (ticket: Ticket, user: Pick<User, 'id'>) =>
  ticket.status === 'REJECTED' && ticket.createdBy === user.id;
