import { Queue, Worker } from 'bullmq';
import { createTransport } from 'nodemailer';
import { drizzle } from 'drizzle-orm/mysql2';
import { isNull, lte, lt } from 'drizzle-orm';
import {
  outbox,
  eq,
  and,
  tickets,
  grants,
  sessions,
} from './database/index.js';
import { unseal } from './auth/secrets.js';
import { notify } from './notifications.js';

const db = drizzle({ connection: process.env.DATABASE_URL! });
const redis = new URL(process.env.REDIS_URL!);
const connection = {
  host: redis.hostname,
  port: Number(redis.port || 6379),
  username: redis.username || undefined,
  password: decodeURIComponent(redis.password) || undefined,
  db: Number(redis.pathname.slice(1) || 0),
  ...(redis.protocol === 'rediss:' ? { tls: {} } : {}),
};
const queue = new Queue('opsflow-mail', { connection });
const smtp = createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_PORT === '465',
  requireTLS: process.env.SMTP_TLS !== 'false',
  auth: process.env.SMTP_USER
    ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
    : undefined,
  connectionTimeout: 10000,
  socketTimeout: 30000,
});
const worker = new Worker(
  'opsflow-mail',
  async (job) => {
    const [row] = await db
      .select()
      .from(outbox)
      .where(and(eq(outbox.id, job.data.id), eq(outbox.state, 'pending')));
    if (!row) return;
    try {
      await smtp.sendMail({
        messageId: '<' + row.id + '@opsflow.local>',
        from: process.env.SMTP_FROM,
        to: row.recipient,
        subject: row.subject,
        text: unseal(row.content),
      });
      await db
        .update(outbox)
        .set({ state: 'sent', content: '' })
        .where(eq(outbox.id, row.id));
    } catch {
      if (job.attemptsMade >= 4)
        await db
          .update(outbox)
          .set({ state: 'failed' })
          .where(eq(outbox.id, row.id));
      throw new Error('SMTP delivery failed');
    }
  },
  { connection },
);
worker.on('error', () => console.error('Mail worker unavailable'));
queue.on('error', () => console.error('Mail queue unavailable'));
async function tick() {
  const now = new Date();
  await db.delete(grants).where(lt(grants.expires, now));
  await db.delete(sessions).where(lt(sessions.expires, now));
  const due = await db
    .select()
    .from(tickets)
    .where(
      and(
        isNull(tickets.pausedAt),
        lte(tickets.dueAt, new Date(Date.now() + 3600000)),
      ),
    );
  for (const t of due) {
    if (!t.policy || !t.dueAt) continue;
    const overdue = t.dueAt < now;
    await db.transaction((tx) =>
      notify(
        tx,
        [t.assigneeId, overdue ? t.policy!.escalation : null],
        t.id,
        (overdue ? 'Overdue' : 'Due soon') + ' • REQ-' + t.number,
        t.id + '-' + t.dueAt!.getTime() + '-' + overdue,
      ),
    );
  }
  if (process.env.SMTP_HOST) {
    const rows = await db
      .select({ id: outbox.id })
      .from(outbox)
      .where(eq(outbox.state, 'pending'))
      .limit(500);
    for (const row of rows)
      await queue.add('deliver', row, {
        jobId: row.id,
        attempts: 5,
        backoff: { type: 'exponential', delay: 15000 },
        removeOnComplete: true,
        removeOnFail: true,
      });
  }
}
let running = false;
async function run() {
  if (running) return;
  running = true;
  try {
    await tick();
  } catch {
    console.error('Background check failed');
  } finally {
    running = false;
  }
}
const timer = setInterval(run, 15000);
void run();
process.once('SIGTERM', async () => {
  clearInterval(timer);
  await worker.close();
  await queue.close();
  await db.$client.end();
});
