import { Injectable } from '@nestjs/common';
import {
  InjectDrizzle,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  and,
  auditLogs,
  count,
  eq,
  inArray,
  max,
  sql,
  tickets,
  type MySql2Database,
  type TicketPriority,
  type TicketStatus,
} from '../database/index.js';
import { CacheService } from '../redis/cache.service.js';

export const STATS_CACHE_KEY = 'tickets:dashboard:stats';
export const STATS_TTL_SECONDS = 120;

export interface TicketStats {
  total: number;
  byStatus: Record<TicketStatus, number>;
  byPriority: Record<TicketPriority, number>;
  // Creation to latest approve/reject decision, for tickets that have been decided.
  avgResolutionSeconds: number | null;
  generatedAt: string;
}

const zeroed = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;

@Injectable()
export class TicketStatsService {
  constructor(
    @InjectDrizzle() private readonly db: MySql2Database,
    private readonly cache: CacheService,
  ) {}

  async getStats(): Promise<TicketStats> {
    const cached = await this.cache.getJson<TicketStats>(STATS_CACHE_KEY);
    if (cached) return cached;

    const stats = await this.compute();
    await this.cache.setJson(STATS_CACHE_KEY, stats, STATS_TTL_SECONDS);
    return stats;
  }

  invalidate() {
    return this.cache.del(STATS_CACHE_KEY);
  }

  private async compute(): Promise<TicketStats> {
    const decisions = this.db
      .select({
        ticketId: auditLogs.ticketId,
        decidedAt: max(auditLogs.createdAt).as('decided_at'),
      })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.action, 'TICKET_STATUS_CHANGED'),
          sql`json_unquote(json_extract(${auditLogs.newState}, '$.status')) in ('APPROVED', 'REJECTED')`,
        ),
      )
      .groupBy(auditLogs.ticketId)
      .as('decisions');

    const [statusRows, priorityRows, [resolution]] = await Promise.all([
      this.db
        .select({ key: tickets.status, total: count() })
        .from(tickets)
        .groupBy(tickets.status),
      this.db
        .select({ key: tickets.priority, total: count() })
        .from(tickets)
        .groupBy(tickets.priority),
      this.db
        .select({
          avg: sql<
            string | null
          >`avg(timestampdiff(second, ${tickets.createdAt}, ${decisions.decidedAt}))`,
        })
        .from(tickets)
        .innerJoin(decisions, eq(decisions.ticketId, tickets.id))
        .where(
          inArray(tickets.status, [
            'APPROVED',
            'REJECTED',
            'CLOSED',
            'IN_FULFILLMENT',
            'FULFILLED',
          ]),
        ),
    ]);

    const byStatus = zeroed(TICKET_STATUSES);
    for (const row of statusRows) byStatus[row.key] = row.total;
    const byPriority = zeroed(TICKET_PRIORITIES);
    for (const row of priorityRows) byPriority[row.key] = row.total;

    return {
      total: Object.values(byStatus).reduce((a, b) => a + b, 0),
      byStatus,
      byPriority,
      avgResolutionSeconds:
        resolution?.avg == null ? null : Math.round(Number(resolution.avg)),
      generatedAt: new Date().toISOString(),
    };
  }
}
