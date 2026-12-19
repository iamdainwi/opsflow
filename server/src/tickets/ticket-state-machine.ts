import type { TicketStatus } from '../database/index.js';

// Transitions a manager/admin may apply via the status endpoint.
// REJECTED -> OPEN is deliberately absent: only the creator can do that, by resubmitting.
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

export const canStaffTransition = (from: TicketStatus, to: TicketStatus) =>
  STAFF_TRANSITIONS[from].includes(to);

export const canResubmit = (status: TicketStatus) => status === 'REJECTED';

export const canAssign = (status: TicketStatus) =>
  status === 'OPEN' || status === 'IN_REVIEW';

// Approving or rejecting is the review step; creators may not review their own tickets.
export const isDecision = (status: TicketStatus) =>
  status === 'APPROVED' || status === 'REJECTED';
