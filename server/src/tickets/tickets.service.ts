import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { AuthUser } from '../auth/auth.types.js';
import { AuditService } from '../audit/audit.service.js';
import { isStaff } from '../common/roles.js';
import {
  InjectDrizzle,
  and,
  asc,
  count,
  desc,
  eq,
  ticketComments,
  tickets,
  users,
  type DbTransaction,
  type MySql2Database,
  type Ticket,
  type TicketStatus,
} from '../database/index.js';
import { TicketStatsService } from './ticket-stats.service.js';
import { UsersService } from '../users/users.service.js';
import type {
  CreateCommentDto,
  CreateTicketDto,
  ListTicketsQueryDto,
  ResubmitTicketDto,
} from './dto/tickets.dto.js';
import {
  canAssign,
  canResubmit,
  canStaffTransition,
  isDecision,
} from './ticket-state-machine.js';

type TicketChanges = Partial<
  Pick<Ticket, 'title' | 'description' | 'category' | 'priority'>
>;

@Injectable()
export class TicketsService {
  constructor(
    @InjectDrizzle() private readonly db: MySql2Database,
    private readonly audit: AuditService,
    private readonly users: UsersService,
    private readonly stats: TicketStatsService,
  ) {}

  async create(actor: AuthUser, dto: CreateTicketDto): Promise<Ticket> {
    const id = createId();
    await this.db.transaction(async (tx) => {
      await tx.insert(tickets).values({
        id,
        title: dto.title,
        description: dto.description,
        category: dto.category,
        priority: dto.priority,
        createdBy: actor.id,
      });
      const [created] = await tx
        .select()
        .from(tickets)
        .where(eq(tickets.id, id));
      await this.audit.record(tx, {
        ticketId: id,
        actorId: actor.id,
        action: 'TICKET_CREATED',
        newState: {
          status: created.status,
          title: created.title,
          category: created.category,
          priority: created.priority,
        },
      });
    });
    await this.stats.invalidate();
    return this.findAccessible(actor, id);
  }

  async list(actor: AuthUser, query: ListTicketsQueryDto) {
    const where = and(
      isStaff(actor.role) ? undefined : eq(tickets.createdBy, actor.id),
      query.status ? eq(tickets.status, query.status) : undefined,
      query.priority ? eq(tickets.priority, query.priority) : undefined,
      query.category ? eq(tickets.category, query.category) : undefined,
      query.assigneeId ? eq(tickets.assigneeId, query.assigneeId) : undefined,
    );

    const [data, [{ total }]] = await Promise.all([
      this.db
        .select()
        .from(tickets)
        .where(where)
        .orderBy(desc(tickets.createdAt), desc(tickets.id))
        .limit(query.limit)
        .offset((query.page - 1) * query.limit),
      this.db.select({ total: count() }).from(tickets).where(where),
    ]);

    return { data, meta: { page: query.page, limit: query.limit, total } };
  }

  // Employees get 404 (not 403) for tickets they don't own, so ids can't be probed.
  async findAccessible(actor: AuthUser, id: string): Promise<Ticket> {
    const [ticket] = await this.db
      .select()
      .from(tickets)
      .where(eq(tickets.id, id))
      .limit(1);
    if (!ticket || (!isStaff(actor.role) && ticket.createdBy !== actor.id)) {
      throw new NotFoundException('Ticket not found');
    }
    return ticket;
  }

  async changeStatus(actor: AuthUser, id: string, to: TicketStatus) {
    const ticket = await this.findAccessible(actor, id);
    if (!canStaffTransition(ticket.status, to)) {
      throw new BadRequestException(
        `Cannot move a ticket from ${ticket.status} to ${to}`,
      );
    }

    if (isDecision(to) && ticket.createdBy === actor.id) {
      throw new ForbiddenException(
        'You cannot approve or reject your own ticket',
      );
    }

    await this.db.transaction(async (tx) => {
      await this.guardedUpdate(tx, ticket, { status: to });
      await this.audit.record(tx, {
        ticketId: id,
        actorId: actor.id,
        action: 'TICKET_STATUS_CHANGED',
        previousState: { status: ticket.status },
        newState: { status: to },
      });
    });
    await this.stats.invalidate();
    return this.findAccessible(actor, id);
  }

  async resubmit(actor: AuthUser, id: string, dto: ResubmitTicketDto) {
    const ticket = await this.findAccessible(actor, id);
    if (ticket.createdBy !== actor.id) {
      throw new ForbiddenException('Only the ticket creator can resubmit it');
    }
    if (!canResubmit(ticket.status)) {
      throw new BadRequestException('Only rejected tickets can be resubmitted');
    }

    const changes: TicketChanges = {};
    const previous: Record<string, unknown> = { status: ticket.status };
    for (const key of [
      'title',
      'description',
      'category',
      'priority',
    ] as const) {
      const value = dto[key];
      if (value !== undefined && value !== ticket[key]) {
        (changes as Record<string, unknown>)[key] = value;
        previous[key] = ticket[key];
      }
    }
    if (Object.keys(changes).length === 0) {
      throw new BadRequestException(
        'Update at least one field before resubmitting',
      );
    }

    await this.db.transaction(async (tx) => {
      await this.guardedUpdate(tx, ticket, { ...changes, status: 'OPEN' });
      await this.audit.record(tx, {
        ticketId: id,
        actorId: actor.id,
        action: 'TICKET_RESUBMITTED',
        previousState: previous,
        newState: { ...changes, status: 'OPEN' },
      });
    });
    await this.stats.invalidate();
    return this.findAccessible(actor, id);
  }

  async assign(actor: AuthUser, id: string, assigneeId: string) {
    const ticket = await this.findAccessible(actor, id);
    if (!canAssign(ticket.status)) {
      throw new BadRequestException(
        'Only OPEN or IN_REVIEW tickets can be assigned',
      );
    }

    const assignee = await this.users.findById(assigneeId);
    if (!assignee || !isStaff(assignee.role)) {
      throw new BadRequestException(
        'Assignee must be an existing manager or admin',
      );
    }
    if (ticket.assigneeId === assigneeId) return ticket;

    await this.db.transaction(async (tx) => {
      await this.guardedUpdate(tx, ticket, { assigneeId });
      await this.audit.record(tx, {
        ticketId: id,
        actorId: actor.id,
        action: 'TICKET_ASSIGNED',
        previousState: { assigneeId: ticket.assigneeId },
        newState: { assigneeId },
      });
    });
    return this.findAccessible(actor, id);
  }

  async getAuditTrail(actor: AuthUser, id: string) {
    await this.findAccessible(actor, id);
    return this.audit.findByTicket(id);
  }

  async addComment(actor: AuthUser, id: string, dto: CreateCommentDto) {
    await this.findAccessible(actor, id);
    const commentId = createId();
    await this.db.insert(ticketComments).values({
      id: commentId,
      ticketId: id,
      authorId: actor.id,
      body: dto.body,
    });
    return {
      id: commentId,
      ticketId: id,
      authorId: actor.id,
      body: dto.body,
    };
  }

  async listComments(actor: AuthUser, id: string) {
    await this.findAccessible(actor, id);
    return this.db
      .select({
        id: ticketComments.id,
        authorId: ticketComments.authorId,
        authorName: users.name,
        body: ticketComments.body,
        createdAt: ticketComments.createdAt,
      })
      .from(ticketComments)
      .innerJoin(users, eq(users.id, ticketComments.authorId))
      .where(eq(ticketComments.ticketId, id))
      .orderBy(asc(ticketComments.createdAt), asc(ticketComments.id));
  }

  // Compare-and-set on status so two concurrent writers can't both act on the same state.
  private async guardedUpdate(
    tx: DbTransaction,
    ticket: Ticket,
    set: Partial<typeof tickets.$inferInsert>,
  ) {
    const [result] = await tx
      .update(tickets)
      .set(set)
      .where(and(eq(tickets.id, ticket.id), eq(tickets.status, ticket.status)));
    if (result.affectedRows === 0) {
      throw new ConflictException('Ticket was modified by someone else; retry');
    }
  }
}
