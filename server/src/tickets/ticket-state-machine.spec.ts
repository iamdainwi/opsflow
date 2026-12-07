import { TICKET_STATUSES } from '../database/index.js';
import {
  canAssign,
  canResubmit,
  canStaffTransition,
  isDecision,
} from './ticket-state-machine.js';

describe('ticket state machine', () => {
  it.each([
    ['OPEN', 'IN_REVIEW'],
    ['OPEN', 'APPROVED'],
    ['OPEN', 'REJECTED'],
    ['IN_REVIEW', 'APPROVED'],
    ['IN_REVIEW', 'REJECTED'],
    ['APPROVED', 'CLOSED'],
    ['REJECTED', 'CLOSED'],
  ] as const)('allows %s -> %s', (from, to) => {
    expect(canStaffTransition(from, to)).toBe(true);
  });

  it.each([
    ['APPROVED', 'OPEN'],
    ['APPROVED', 'IN_REVIEW'],
    ['REJECTED', 'OPEN'],
    ['IN_REVIEW', 'OPEN'],
    ['OPEN', 'CLOSED'],
    ['IN_REVIEW', 'CLOSED'],
    ['CLOSED', 'OPEN'],
  ] as const)('rejects %s -> %s', (from, to) => {
    expect(canStaffTransition(from, to)).toBe(false);
  });

  it('never allows a transition out of CLOSED or into the same status', () => {
    for (const status of TICKET_STATUSES) {
      expect(canStaffTransition('CLOSED', status)).toBe(false);
      expect(canStaffTransition(status, status)).toBe(false);
    }
  });

  it('only allows resubmission of rejected tickets', () => {
    expect(TICKET_STATUSES.filter(canResubmit)).toEqual(['REJECTED']);
  });

  it('only allows assignment while OPEN or IN_REVIEW', () => {
    expect(TICKET_STATUSES.filter(canAssign)).toEqual(['OPEN', 'IN_REVIEW']);
  });

  it('treats only approve and reject as review decisions', () => {
    expect(TICKET_STATUSES.filter(isDecision)).toEqual([
      'APPROVED',
      'REJECTED',
    ]);
  });
});
