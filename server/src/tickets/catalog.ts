import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DateTime } from 'luxon';
import type { AuthUser } from '../auth/auth.types.js';
import type {
  organization,
  Policy,
  Ticket,
  TicketStatus,
} from '../database/index.js';
type Schedule = Pick<
  typeof organization.$inferSelect,
  'startHour' | 'endHour' | 'weekdays' | 'timezone'
>;
export function deadline(start: Date, hours: number, s: Schedule) {
  let cursor: DateTime = DateTime.fromJSDate(start, { zone: s.timezone });
  let left = hours * 3600000;
  if (!cursor.isValid || !s.weekdays.length || s.startHour >= s.endHour)
    throw new BadRequestException('Invalid working calendar');
  while (left > 0) {
    const day: DateTime = cursor.startOf('day');
    const begin = day.set({ hour: s.startHour });
    const end = day.set({ hour: s.endHour });
    if (cursor < begin) cursor = begin;
    if (s.weekdays.includes(cursor.weekday) && cursor < end) {
      const ms = Math.min(left, end.toMillis() - cursor.toMillis());
      left -= ms;
      if (left === 0) return cursor.plus({ milliseconds: ms }).toJSDate();
    }
    cursor = day.plus({ days: 1 });
  }
  return cursor.toJSDate();
}
// Only consume time inside working windows while a request is waiting for staff.
export function resumeDeadline(
  paused: Date,
  due: Date,
  now: Date,
  s: Schedule,
) {
  if (paused >= due) return due;
  let cursor: DateTime = DateTime.fromJSDate(paused, { zone: s.timezone });
  let remaining = 0;
  while (cursor.toMillis() < due.getTime()) {
    const day: DateTime = cursor.startOf('day');
    if (s.weekdays.includes(cursor.weekday)) {
      const start = Math.max(
        cursor.toMillis(),
        day.set({ hour: s.startHour }).toMillis(),
      );
      const end = Math.min(
        due.getTime(),
        day.set({ hour: s.endHour }).toMillis(),
      );
      remaining += Math.max(0, end - start);
    }
    cursor = day.plus({ days: 1 });
  }
  return deadline(now, remaining / 3600000, s);
}
export const categories = {
  access: 'IT_ACCESS',
  equipment: 'INFRASTRUCTURE',
  software: 'PROCUREMENT',
} as const;
const required = {
  access: ['System', 'Permission', 'Required date'],
  equipment: ['Equipment', 'Quantity', 'Location', 'Required date'],
  software: ['Product', 'Vendor', 'Licenses', 'Cost', 'Currency'],
};
export function validateAnswers(
  kind: Policy['kind'],
  answers?: Record<string, string>,
) {
  const names = required[kind];
  const allowed = [
    ...names,
    ...(kind === 'access'
      ? ['Expiration']
      : kind === 'equipment'
        ? ['Replacement reason']
        : []),
  ];
  if (
    !answers ||
    Object.entries(answers).some(
      ([k, v]) =>
        !allowed.includes(k) || typeof v !== 'string' || v.length > 300,
    ) ||
    names.some((k) => !answers[k]?.trim())
  )
    throw new BadRequestException('Complete all required request fields');
  if (
    kind === 'software' &&
    (!/^\d{1,10}(\.\d{1,2})?$/.test(answers.Cost) ||
      !/^[A-Z]{3}$/.test(answers.Currency))
  )
    throw new BadRequestException(
      'Enter a valid cost and three-letter currency',
    );
  if (
    kind !== 'access' &&
    !/^[1-9]\d{0,5}$/.test(answers.Quantity ?? answers.Licenses)
  )
    throw new BadRequestException('Enter a positive quantity');
  for (const key of ['Required date', 'Expiration'])
    if (
      answers[key] &&
      DateTime.fromISO(answers[key]).toISODate() !== answers[key]
    )
      throw new BadRequestException('Invalid date');
  if (answers.Expiration && answers.Expiration < answers['Required date'])
    throw new BadRequestException('Expiration precedes required date');
}
export function permissions(t: Ticket, u: AuthUser) {
  const creator = t.createdBy === u.id;
  const reviewer = !creator && u.role !== 'employee' && t.assigneeId === u.id;
  const reviewing = ['OPEN', 'IN_REVIEW'].includes(t.status);
  const fulfillment = ['APPROVED', 'IN_FULFILLMENT'].includes(t.status);
  const actions: TicketStatus[] = [];
  if (reviewing && reviewer) {
    if (t.status === 'OPEN') actions.push('IN_REVIEW');
    actions.push('APPROVED', 'CHANGES_REQUESTED', 'REJECTED');
  }
  if (creator && (reviewing || t.status === 'CHANGES_REQUESTED'))
    actions.push('CANCELLED');
  if (fulfillment && reviewer)
    actions.push(t.status === 'APPROVED' ? 'IN_FULFILLMENT' : 'FULFILLED');
  if (creator && t.status === 'FULFILLED')
    actions.push('CLOSED', 'IN_FULFILLMENT');
  return {
    actions,
    canAssign:
      u.role === 'admin' &&
      (reviewing || fulfillment || t.status === 'CHANGES_REQUESTED'),
    canResubmit: creator && t.status === 'CHANGES_REQUESTED',
  };
}
export function transition(
  t: Ticket,
  u: AuthUser,
  to: TicketStatus,
  reason: string | undefined,
  s: Schedule,
  now = new Date(),
) {
  if (!t.policy || !permissions(t, u).actions.includes(to))
    throw new ForbiddenException('This action is unavailable');
  if (
    ['CHANGES_REQUESTED', 'REJECTED', 'CANCELLED', 'FULFILLED'].includes(to) ||
    (t.status === 'FULFILLED' && to === 'IN_FULFILLMENT')
  ) {
    if (!reason?.trim())
      throw new BadRequestException('Include a reason or completion note');
  }
  const late = !!t.dueAt && t.dueAt < now;
  const change: Partial<Ticket> = { status: to };
  switch (to) {
    case 'CHANGES_REQUESTED':
      change.pausedAt = now;
      break;
    case 'APPROVED':
      change.assigneeId =
        t.policy.owner === t.createdBy ? t.assigneeId : t.policy.owner;
      change.dueAt = deadline(now, t.policy.fulfillHours, s);
      change.decidedAt = now;
      change.reviewLate = late;
      break;
    case 'REJECTED':
      change.decidedAt = now;
      change.reviewLate = late;
      change.dueAt = null;
      break;
    case 'IN_FULFILLMENT':
      if (t.status === 'FULFILLED') {
        change.fulfilledAt = null;
        change.fulfillLate = null;
        change.dueAt = deadline(now, t.policy.fulfillHours, s);
      }
      break;
    case 'FULFILLED':
      change.fulfilledAt = now;
      change.fulfillLate = late;
      change.dueAt = null;
      break;
    case 'CANCELLED':
      change.dueAt = null;
      change.pausedAt = null;
      break;
  }
  return change;
}
