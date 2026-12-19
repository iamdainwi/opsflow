import { sql } from 'drizzle-orm';
import {
  text,
  boolean,
  json,
  int,
  varchar,
  timestamp,
  mysqlTable,
  mysqlEnum,
  index,
} from 'drizzle-orm/mysql-core';
import { createId } from '@paralleldrive/cuid2';
import { users } from './users.schema.js';

export const TICKET_CATEGORIES = [
  'IT_ACCESS',
  'INFRASTRUCTURE',
  'PROCUREMENT',
] as const;
export const TICKET_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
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

export type TicketCategory = (typeof TICKET_CATEGORIES)[number];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const tickets = mysqlTable(
  'tickets',
  {
    id: varchar({ length: 256 })
      .$defaultFn(() => createId())
      .primaryKey()
      .notNull(),
    number: int().autoincrement().unique().notNull(),
    version: int().default(1).notNull(),
    policy: json().$type<import('./operations.schema.js').Policy>(),
    answers: json().$type<Record<string, string>>(),
    dueAt: timestamp('due_at'),
    pausedAt: timestamp('paused_at'),
    decidedAt: timestamp('decided_at'),
    fulfilledAt: timestamp('fulfilled_at'),
    reviewLate: boolean('review_late'),
    fulfillLate: boolean('fulfill_late'),
    title: varchar({ length: 256 }).notNull(),
    description: text(),
    category: mysqlEnum(TICKET_CATEGORIES).default('IT_ACCESS').notNull(),
    priority: mysqlEnum(TICKET_PRIORITIES).default('MEDIUM').notNull(),
    status: mysqlEnum(TICKET_STATUSES).default('OPEN').notNull(),
    createdBy: varchar('created_by', { length: 256 })
      .references(() => users.id)
      .notNull(),
    assigneeId: varchar('assignee_id', { length: 256 }).references(
      () => users.id,
    ),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull().onUpdateNow(),
  },
  (t) => [
    index('tickets_due').on(t.dueAt),
    index('tickets_status_created_at_idx').on(t.status, t.createdAt),
    index('tickets_created_by_idx').on(t.createdBy),
    index('tickets_assignee_id_idx').on(t.assigneeId),
  ],
);

export const ticketComments = mysqlTable(
  'ticket_comments',
  {
    id: varchar({ length: 256 })
      .$defaultFn(() => createId())
      .primaryKey()
      .notNull(),
    ticketId: varchar('ticket_id', { length: 256 })
      .references(() => tickets.id)
      .notNull(),
    authorId: varchar('author_id', { length: 256 })
      .references(() => users.id)
      .notNull(),
    internal: boolean().default(false).notNull(),
    body: text().notNull(),
    createdAt: timestamp('created_at', { fsp: 3 })
      .default(sql`(CURRENT_TIMESTAMP(3))`)
      .notNull(),
  },
  (t) => [index('ticket_comments_ticket_id_idx').on(t.ticketId)],
);

export type Ticket = typeof tickets.$inferSelect;
