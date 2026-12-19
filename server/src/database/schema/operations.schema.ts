import { createId } from '@paralleldrive/cuid2';
import {
  mysqlTable,
  varchar,
  timestamp,
  int,
  json,
  text,
  mysqlEnum,
  index,
} from 'drizzle-orm/mysql-core';
import { users } from './users.schema.js';

const id = () =>
  varchar({ length: 64 })
    .primaryKey()
    .$defaultFn(() => createId());
const user = () =>
  varchar('user_id', { length: 256 })
    .references(() => users.id)
    .notNull();
const created = () => timestamp('created_at').defaultNow().notNull();
export const organization = mysqlTable('organization', {
  id: int().primaryKey(),
  name: varchar({ length: 100 }).notNull(),
  timezone: varchar({ length: 80 }).notNull(),
  startHour: int('start_hour').default(9).notNull(),
  endHour: int('end_hour').default(17).notNull(),
  weekdays: json().$type<number[]>().notNull(),
  logo: text(),
});
export const sessions = mysqlTable('sessions', {
  id: id(),
  userId: user(),
  createdAt: created(),
  expires: timestamp().notNull(),
});
export const grants = mysqlTable(
  'account_links',
  {
    digest: varchar({ length: 64 }).primaryKey(),
    email: varchar({ length: 254 }).notNull(),
    purpose: mysqlEnum(['invite', 'reset']).notNull(),
    expires: timestamp().notNull(),
  },
  (t) => [index('account_email').on(t.email)],
);
export const templates = mysqlTable('request_templates', {
  id: int().primaryKey().autoincrement(),
  kind: mysqlEnum(['access', 'equipment', 'software']).notNull(),
  reviewer: userRef('reviewer'),
  owner: userRef('owner'),
  escalation: userRef('escalation'),
  priority: mysqlEnum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).notNull(),
  reviewHours: int('review_hours').notNull(),
  fulfillHours: int('fulfill_hours').notNull(),
  createdAt: created(),
});
function userRef(name: string) {
  return varchar(name, { length: 256 })
    .references(() => users.id)
    .notNull();
}
export type Policy = typeof templates.$inferSelect;
export const notifications = mysqlTable(
  'notifications',
  {
    id: id(),
    userId: user(),
    message: varchar({ length: 256 }).notNull(),
    ticketId: varchar('ticket_id', { length: 256 }),
    createdAt: created(),
    readAt: timestamp('read_at'),
    dedupe: varchar({ length: 256 }).unique(),
  },
  (t) => [index('notification_user').on(t.userId, t.createdAt)],
);
export const outbox = mysqlTable(
  'outbox',
  {
    id: id(),
    recipient: varchar({ length: 254 }).notNull(),
    subject: varchar({ length: 256 }).notNull(),
    content: text().notNull(),
    createdAt: created(),
    state: mysqlEnum(['pending', 'sent', 'failed'])
      .default('pending')
      .notNull(),
  },
  (t) => [index('outbox_state').on(t.state, t.createdAt)],
);
export const files = mysqlTable(
  'attachments',
  {
    id: id(),
    userId: user(),
    ticketId: varchar('ticket_id', { length: 256 }).notNull(),
    name: varchar({ length: 180 }).notNull(),
    type: varchar({ length: 60 }).notNull(),
    createdAt: created(),
  },
  (t) => [index('attachment_ticket').on(t.ticketId)],
);
