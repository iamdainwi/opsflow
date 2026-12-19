import {
  varchar,
  boolean,
  text,
  json,
  bigint,
  timestamp,
  mysqlEnum,
  mysqlTable,
} from 'drizzle-orm/mysql-core';
import { createId } from '@paralleldrive/cuid2';

export const ROLES = ['employee', 'manager', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const users = mysqlTable('users', {
  id: varchar({ length: 256 })
    .$defaultFn(() => createId())
    .primaryKey()
    .notNull(),
  name: varchar({ length: 256 }).notNull(),
  email: varchar({ length: 256 }).unique().notNull(),
  suspended: boolean().default(false).notNull(),
  mfa: text(),
  recovery: json().$type<string[]>(),
  lastOtp: bigint('last_otp', { mode: 'number' }),
  password: varchar({ length: 256 }).notNull(),
  roles: mysqlEnum(ROLES).default('employee').notNull(),
  created_at: timestamp().defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
