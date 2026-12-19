import { queryResult } from '../../test/helpers/query-mock.js';
import { TicketsService } from './tickets.service.js';
import {
  resumeDeadline,
  deadline,
  permissions,
  transition,
  validateAnswers,
} from './catalog.js';
import type { Ticket, Policy } from '../database/index.js';
import type { AuthUser } from '../auth/auth.types.js';
const admin: AuthUser = { id: 'a', role: 'admin', email: 'admin@x.test' };
const owner: AuthUser = { id: 'e', role: 'employee', email: 'owner@x.test' };
const policy: Policy = {
  id: 1,
  kind: 'access',
  reviewer: 'a',
  owner: 'm',
  escalation: 'm',
  reviewHours: 8,
  fulfillHours: 16,
  priority: 'MEDIUM',
  createdAt: new Date(),
};
const calendar = {
  timezone: 'Asia/Kolkata',
  startHour: 9,
  endHour: 17,
  weekdays: [1, 2, 3, 4, 5],
};
const answers = {
  System: 'VPN',
  Permission: 'Use',
  'Required date': '2027-01-01',
};
const dto = {
  policyId: 1,
  category: 'IT_ACCESS' as const,
  title: 'VPN',
  answers,
  description: 'Work',
};
const ticket = {
  ...dto,
  id: 't',
  number: 1,
  createdBy: 'e',
  assigneeId: 'a',
  status: 'OPEN',
  version: 1,
  policy,
  priority: 'MEDIUM',
  createdAt: new Date(),
  updatedAt: new Date(),
  dueAt: null,
  pausedAt: null,
  decidedAt: null,
  fulfilledAt: null,
  reviewLate: null,
  fulfillLate: null,
} satisfies Ticket;
const update = vi.fn(() => queryResult([{ affectedRows: 1 }]));
const insert = vi.fn(() => queryResult([{ affectedRows: 1 }]));
const select = vi.fn(() => queryResult([]));
const db = {
  select,
  insert,
  update,
  transaction: (fn: (t: unknown) => unknown) => fn(db),
};
const audit = { record: vi.fn() };
const users = { findById: vi.fn() };
const service = new TicketsService(
  db as never,
  audit as never,
  users as never,
  { invalidate: vi.fn() } as never,
);
function rows(...values: unknown[]) {
  for (const item of values)
    select.mockReturnValueOnce(queryResult(item ? [item] : []));
}
beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  users.findById.mockResolvedValue(admin);
});
describe('service catalog', () => {
  it('skips weekends and starts in the organization time zone', () => {
    expect(
      resumeDeadline(
        new Date('2026-12-18T10:30:00Z'),
        new Date('2026-12-21T04:30:00Z'),
        new Date('2026-12-21T04:30:00Z'),
        calendar,
      ).toISOString(),
    ).toBe('2026-12-21T06:30:00.000Z');
    expect(
      deadline(new Date('2026-12-18T10:30:00Z'), 2, calendar).toISOString(),
    ).toBe('2026-12-21T04:30:00.000Z');
  });
  it('validates structured fields and dates', () => {
    validateAnswers('access', answers);
    validateAnswers('software', {
      Product: 'CAD',
      Vendor: 'ABC',
      Licenses: '2',
      Cost: '45.00',
      Currency: 'USD',
    });
    validateAnswers('equipment', {
      Equipment: 'Laptop',
      Quantity: '1',
      Location: 'Office',
      'Required date': '2027-02-01',
    });
    expect(() =>
      validateAnswers('access', { ...answers, Expiration: '2026-12-01' }),
    ).toThrow();
    expect(() =>
      validateAnswers('access', { ...answers, unexpected: 'no' }),
    ).toThrow();
    expect(() => validateAnswers('equipment', {})).toThrow();
  });
  it('prevents self approval and provides recovery for failed fulfillment', () => {
    expect(permissions({ ...ticket, createdBy: 'a' }, admin).actions).toEqual([
      'CANCELLED',
    ]);
    expect(() =>
      transition(ticket, owner, 'APPROVED', undefined, calendar),
    ).toThrow();
    expect(() => transition(ticket, admin, 'REJECTED', '', calendar)).toThrow();
    expect(
      transition(ticket, admin, 'APPROVED', undefined, calendar),
    ).toMatchObject({ assigneeId: 'm', decidedAt: expect.any(Date) });
    expect(
      transition(
        { ...ticket, status: 'FULFILLED' },
        owner,
        'IN_FULFILLMENT',
        'Still broken',
        calendar,
      ),
    ).toMatchObject({ fulfilledAt: null, dueAt: expect.any(Date) });
    expect(
      transition(
        { ...ticket, status: 'FULFILLED' },
        owner,
        'CLOSED',
        undefined,
        calendar,
      ),
    ).toEqual({ status: 'CLOSED' });
  });
  it('publishes a revision and checks all staff', async () => {
    rows(policy);
    expect(await service.configure(admin, policy)).toEqual([policy]);
    expect(audit.record).toHaveBeenCalledWith(
      db,
      expect.objectContaining({ action: 'POLICY_CHANGED' }),
    );
    users.findById.mockResolvedValueOnce({ suspended: true });
    await expect(service.configure(admin, policy)).rejects.toThrow();
    users.findById.mockResolvedValueOnce(null);
    await expect(service.configure(admin, policy)).rejects.toThrow();
  });
  it('submits a snapshot and returns server-computed actions', async () => {
    rows(policy, null, null, calendar, ticket, null, { ...ticket });
    const result = await service.submit(owner, dto);
    expect(result).toMatchObject({ policy, actions: ['CANCELLED'] });
    expect(audit.record).toHaveBeenCalledOnce();
  });
  it('rejects legacy submissions, stale revisions and self-routing', async () => {
    rows(policy, null, null);
    await expect(
      service.submit(owner, { ...dto, policyId: undefined }),
    ).rejects.toThrow('catalog');
    await expect(service.submit(owner, dto)).rejects.toThrow(
      'template changed',
    );
    rows({ ...policy, escalation: 'a' }, null, null);
    await expect(service.submit(admin, dto)).rejects.toThrow(
      'different active',
    );
  });
  it('checks the revision before recording a decision', async () => {
    rows({ ...ticket }, { ...ticket }, calendar, null, null, {
      ...ticket,
      status: 'APPROVED',
    });
    await expect(
      service.changeStatus(admin, 't', 'APPROVED', {
        version: 2,
        status: 'APPROVED',
      }),
    ).rejects.toThrow('changed');
    const result = await service.changeStatus(admin, 't', 'APPROVED', {
      version: 1,
      status: 'APPROVED',
    });
    expect(result.status).toBe('APPROVED');
    expect(update).toHaveBeenCalledOnce();
  });
  it('allows a creator to correct requested information', async () => {
    const paused = {
      ...ticket,
      status: 'CHANGES_REQUESTED',
      pausedAt: new Date(),
      dueAt: new Date(),
    };
    rows(paused, calendar, null, ticket);
    await service.resubmit(owner, 't', {
      version: 1,
      answers: { ...answers, System: 'Cloud' },
    });
    expect(audit.record).toHaveBeenCalledWith(
      db,
      expect.objectContaining({ action: 'TICKET_RESUBMITTED' }),
    );
  });
  it('audits manual assignment and requires a reason', async () => {
    rows(ticket, ticket, null, ticket);
    await expect(
      service.assign(admin, 't', 'm', { assigneeId: 'm', version: 1 }),
    ).rejects.toThrow();
    await service.assign(admin, 't', 'm', {
      assigneeId: 'm',
      version: 1,
      reason: 'Leave',
    });
    expect(audit.record).toHaveBeenCalledWith(
      db,
      expect.objectContaining({ action: 'TICKET_ASSIGNED' }),
    );
  });
  it('filters reports by date and supports saved queue views', async () => {
    await expect(service.report('no')).rejects.toThrow();
    await expect(service.report('2026-03-01', '2026-03-02')).resolves.toEqual(
      [],
    );
    await expect(service.report()).resolves.toEqual([]);
    for (const queue of [
      'review',
      'mine',
      'overdue',
      'due',
      'unassigned',
    ] as const) {
      rows(ticket, { total: 1 });
      const result = await service.list(admin, {
        queue,
        page: 1,
        limit: 10,
        sort: queue === 'review' ? 'oldest' : 'deadline',
        q: 'REQ-1',
        priority: 'MEDIUM',
        category: 'IT_ACCESS',
        status: 'OPEN',
        assigneeId: 'a',
      });
      expect(result.meta.total).toBe(1);
    }
  });
  it('keeps private comments out of requester activity', async () => {
    rows(ticket, ticket, null);
    await expect(
      service.addComment(owner, 't', { body: 'note', internal: true }),
    ).rejects.toThrow();
    await service.addComment(admin, 't', { body: 'note', internal: true });
    expect(audit.record).not.toHaveBeenCalled();
  });
});
