import { drizzle } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { resolve } from 'node:path';

const db = drizzle({ connection: process.env.DATABASE_URL! });
await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') });
if (process.env.RESTRICT_RUNTIME === 'true') {
  try {
    await db.$client.query(
      "REVOKE ALL PRIVILEGES ON opsflow.* FROM 'opsflow'@'%'",
    );
  } catch (error) {
    if ((error as { code?: string }).code !== 'ER_NONEXISTING_GRANT')
      throw error;
  }
  const [rows] = await db.$client.query('SHOW TABLES');
  for (const row of rows as Record<string, string>[]) {
    const name = Object.values(row)[0];
    if (!/^[a-z_]+$/.test(name) || name.startsWith('_')) continue;
    const grants =
      name === 'audit_logs' || name === 'request_templates'
        ? 'SELECT,INSERT'
        : 'SELECT,INSERT,UPDATE,DELETE';
    await db.$client.query(
      'GRANT ' + grants + ' ON opsflow.`' + name + "` TO 'opsflow'@'%'",
    );
  }
}
await db.$client.end();
