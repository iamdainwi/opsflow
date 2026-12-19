import { sql } from 'drizzle-orm';
import {
  bigint,
  index,
  json,
  mysqlEnum,
  mysqlTable,
  timestamp,
  varchar,
} from 'drizzle-orm/mysql-core';
import { createId } from '@paralleldrive/cuid2';
import { tickets } from './tickets.schema.js';
import { users } from './users.schema.js';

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
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const auditLogs = mysqlTable(
  'audit_logs',
  {
    id: varchar({ length: 256 })
      .$defaultFn(() => createId())
      .primaryKey()
      .notNull(),
    // Insert-order tiebreaker: created_at alone can tie within the same millisecond.
    seq: bigint({ mode: 'number', unsigned: true }).autoincrement().unique(),
    // Null for events that aren't tied to a ticket (e.g. role changes).
    ticketId: varchar('ticket_id', { length: 256 }).references(
      () => tickets.id,
    ),
    actorId: varchar('actor_id', { length: 256 })
      .references(() => users.id)
      .notNull(),
    action: mysqlEnum(AUDIT_ACTIONS).notNull(),
    previousState: json('previous_state').$type<Record<string, unknown>>(),
    newState: json('new_state').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { fsp: 3 })
      .default(sql`(CURRENT_TIMESTAMP(3))`)
      .notNull(),
  },
  (t) => [index('audit_logs_ticket_id_idx').on(t.ticketId)],
);
