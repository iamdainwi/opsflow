import {
  eq,
  users,
  notifications,
  outbox,
  type DbExecutor,
} from './database/index.js';
import { seal } from './auth/secrets.js';
export async function mail(
  tx: DbExecutor,
  recipient: string,
  subject: string,
  body: string,
) {
  await tx.insert(outbox).values({ recipient, subject, content: seal(body) });
}
export async function notify(
  tx: DbExecutor,
  ids: (string | null)[],
  ticketId: string,
  message: string,
  dedupe?: string,
) {
  for (const id of new Set(ids)) {
    if (!id) continue;
    const [user] = await tx
      .select({ email: users.email, suspended: users.suspended })
      .from(users)
      .where(eq(users.id, id));
    if (!user || user.suspended) continue;
    const [result] = await tx
      .insert(notifications)
      .ignore()
      .values({
        userId: id,
        message,
        ticketId,
        dedupe: dedupe ? dedupe + '-' + id : null,
      });
    if (result.affectedRows && process.env.SMTP_HOST)
      await mail(
        tx,
        user.email,
        'OpsFlow • ' + message,
        message + '\n\n' + process.env.PUBLIC_URL + '/tickets/' + ticketId,
      );
  }
}
