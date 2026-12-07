import { describe, expect, it } from 'vitest';
import { admin, employee, makeTicket, manager } from '@/tests/fixtures';
import { availableTransitions, canAssign, canResubmit } from './workflow';

describe('availableTransitions', () => {
  it('offers employees nothing', () => {
    expect(availableTransitions(makeTicket(), employee)).toEqual([]);
  });

  it.each([
    ['OPEN', ['IN_REVIEW', 'APPROVED', 'REJECTED']],
    ['IN_REVIEW', ['APPROVED', 'REJECTED']],
    ['APPROVED', ['CLOSED']],
    ['REJECTED', ['CLOSED']],
    ['CLOSED', []],
  ] as const)('staff on a %s ticket', (status, expected) => {
    expect(availableTransitions(makeTicket({ status }), manager)).toEqual(
      expected,
    );
  });

  it('hides approve and reject on the staff member’s own ticket', () => {
    const own = makeTicket({ createdBy: manager.id });
    expect(availableTransitions(own, manager)).toEqual(['IN_REVIEW']);
    expect(
      availableTransitions(
        makeTicket({ createdBy: admin.id, status: 'IN_REVIEW' }),
        admin,
      ),
    ).toEqual([]);
  });

  it('still lets them close their own decided ticket', () => {
    const own = makeTicket({ createdBy: manager.id, status: 'APPROVED' });
    expect(availableTransitions(own, manager)).toEqual(['CLOSED']);
  });
});

describe('canAssign', () => {
  it('is for staff on open or in-review tickets only', () => {
    expect(canAssign(makeTicket({ status: 'OPEN' }), 'manager')).toBe(true);
    expect(canAssign(makeTicket({ status: 'IN_REVIEW' }), 'admin')).toBe(true);
    expect(canAssign(makeTicket({ status: 'APPROVED' }), 'manager')).toBe(
      false,
    );
    expect(canAssign(makeTicket({ status: 'OPEN' }), 'employee')).toBe(false);
  });
});

describe('canResubmit', () => {
  it('is for the creator of a rejected ticket', () => {
    const rejected = makeTicket({ status: 'REJECTED' });
    expect(canResubmit(rejected, employee)).toBe(true);
    expect(canResubmit(rejected, manager)).toBe(false);
    expect(canResubmit(makeTicket({ status: 'OPEN' }), employee)).toBe(false);
  });
});
