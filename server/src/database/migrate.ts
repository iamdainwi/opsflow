import { drizzle } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { resolve } from 'node:path';

const db = drizzle({ connection: process.env.DATABASE_URL! });
await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') });
await db.$client.end();
