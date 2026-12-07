export { InjectDrizzle } from '@nestjs/drizzle';
export { eq, and, or, desc, asc, count, max, inArray, sql } from 'drizzle-orm';

import type { MySql2Database } from 'drizzle-orm/mysql2';
export type { MySql2Database };
export type DbTransaction = Parameters<
  Parameters<MySql2Database['transaction']>[0]
>[0];
export type DbExecutor = MySql2Database | DbTransaction;

export * from './schema/index.js';
