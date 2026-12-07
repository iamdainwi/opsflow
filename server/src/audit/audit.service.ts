import { Injectable } from '@nestjs/common';
import {
  InjectDrizzle,
  asc,
  auditLogs,
  eq,
  users,
  type AuditAction,
  type DbExecutor,
  type MySql2Database,
} from '../database/index.js';

export interface AuditEntry {
  ticketId?: string | null;
  actorId: string;
  action: AuditAction;
  previousState?: Record<string, unknown> | null;
  newState?: Record<string, unknown> | null;
}

// Append-only: this service intentionally exposes no update or delete.
@Injectable()
export class AuditService {
  constructor(@InjectDrizzle() private readonly db: MySql2Database) {}

  // Takes the caller's transaction so the audit row commits or rolls back with the change it describes.
  async record(executor: DbExecutor, entry: AuditEntry) {
    await executor.insert(auditLogs).values({
      ticketId: entry.ticketId ?? null,
      actorId: entry.actorId,
      action: entry.action,
      previousState: entry.previousState ?? null,
      newState: entry.newState ?? null,
    });
  }

  findByTicket(ticketId: string) {
    return this.db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        actorId: auditLogs.actorId,
        actorName: users.name,
        previousState: auditLogs.previousState,
        newState: auditLogs.newState,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .innerJoin(users, eq(users.id, auditLogs.actorId))
      .where(eq(auditLogs.ticketId, ticketId))
      .orderBy(asc(auditLogs.seq));
  }
}
