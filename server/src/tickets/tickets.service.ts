import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import { createId } from '@paralleldrive/cuid2';
import type { AuthUser } from '../auth/auth.types.js';
import { AuditService } from '../audit/audit.service.js';
import { isStaff } from '../common/roles.js';
import {
  InjectDrizzle,
  organization,
  templates,
  or,
  sql,
  inArray,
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
import { isNull, like, lt, gt, gte, lte } from 'drizzle-orm';
import { notify } from '../notifications.js';
import {
  resumeDeadline,
  categories,
  validateAnswers,
  permissions,
  deadline,
  transition,
} from './catalog.js';
import { TicketStatsService } from './ticket-stats.service.js';
import { UsersService } from '../users/users.service.js';
import type {
  CreateCommentDto,
  PolicyDto,
  UpdateStatusDto,
  AssignTicketDto,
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

  async catalog() {
    const latest = await Promise.all(
      (['access', 'equipment', 'software'] as const).map(
        async (kind) =>
          (
            await this.db
              .select()
              .from(templates)
              .where(eq(templates.kind, kind))
              .orderBy(desc(templates.id))
              .limit(1)
          )[0],
      ),
    );
    return latest.filter(Boolean);
  }
  async configure(actor: AuthUser, dto: PolicyDto) {
    for (const id of [dto.reviewer, dto.owner, dto.escalation]) {
      const person = await this.users.findById(id);
      if (!person || person.suspended || !isStaff(person.role))
        throw new BadRequestException('Choose active staff');
    }
    await this.db.transaction(async (tx) => {
      await tx.insert(templates).values(dto);
      await this.audit.record(tx, {
        action: 'POLICY_CHANGED',
        actorId: actor.id,
        newState: Object.fromEntries(Object.entries(dto)),
      });
    });
    return this.catalog();
  }
  private async calendar() {
    const [calendar] = await this.db.select().from(organization);
    if (!calendar) throw new BadRequestException('Finish setup first');
    return calendar;
  }
  async submit(actor: AuthUser, dto: CreateTicketDto) {
    if (!dto.policyId && (await this.catalog()).length)
      throw new BadRequestException('Choose a service from the catalog');
    return this.create(actor, dto);
  }
  async report(from?: string, to?: string) {
    const date = (value?: string, end = false) => {
      if (!value) return;
      const d = new Date(value + (end ? 'T23:59:59.999Z' : 'T00:00:00Z'));
      if (!Number.isFinite(d.getTime()))
        throw new BadRequestException('Invalid report date');
      return d;
    };
    const start = date(from),
      end = date(to, true);
    return this.db
      .select({
        number: tickets.number,
        category: tickets.category,
        status: tickets.status,
        createdAt: tickets.createdAt,
        decidedAt: tickets.decidedAt,
        fulfilledAt: tickets.fulfilledAt,
        assigneeId: tickets.assigneeId,
        dueAt: tickets.dueAt,
        pausedAt: tickets.pausedAt,
        reviewLate: tickets.reviewLate,
        fulfillLate: tickets.fulfillLate,
      })
      .from(tickets)
      .where(
        and(
          start ? gte(tickets.createdAt, start) : undefined,
          end ? lte(tickets.createdAt, end) : undefined,
        ),
      )
      .orderBy(desc(tickets.createdAt))
      .limit(10000);
  }
  async create(actor: AuthUser, dto: CreateTicketDto): Promise<Ticket> {
    const id = createId();
    const policy = dto.policyId
      ? (await this.catalog()).find((p) => p.id === dto.policyId)
      : undefined;
    if (dto.policyId && !policy)
      throw new ConflictException('The template changed. Refresh the catalog.');
    let initial: Partial<Ticket> = {};
    if (policy) {
      validateAnswers(policy.kind, dto.answers);
      const reviewer =
        policy.reviewer === actor.id ? policy.escalation : policy.reviewer;
      const staff = await this.users.findById(reviewer);
      if (
        !staff ||
        !isStaff(staff.role) ||
        staff.suspended ||
        actor.id === reviewer
      )
        throw new BadRequestException(
          'Configure a different active reviewer or escalation contact',
        );
      initial = {
        policy,
        answers: dto.answers,
        category: categories[policy.kind],
        priority: policy.priority,
        assigneeId: reviewer,
        dueAt: deadline(new Date(), policy.reviewHours, await this.calendar()),
      };
    }
    await this.db.transaction(async (tx) => {
      await tx.insert(tickets).values({
        id,
        title: dto.title,
        description: dto.description,
        category: dto.category,
        priority: dto.priority,
        createdBy: actor.id,
        ...initial,
      });
      const [created] = await tx
        .select()
        .from(tickets)
        .where(eq(tickets.id, id));
      if (policy)
        await notify(
          tx,
          [created.assigneeId],
          id,
          'Review requested • REQ-' + created.number,
        );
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
    const term = query.q?.trim();
    const where = and(
      term
        ? or(
            like(tickets.title, '%' + term + '%'),
            eq(tickets.number, Number(term.replace(/^REQ-/i, '')) || -1),
          )
        : undefined,
      query.queue === 'pending'
        ? inArray(tickets.status, ['OPEN', 'IN_REVIEW'])
        : undefined,
      query.queue === 'review'
        ? and(
            eq(tickets.assigneeId, actor.id),
            inArray(tickets.status, ['OPEN', 'IN_REVIEW']),
          )
        : undefined,
      query.queue === 'unassigned'
        ? and(
            isNull(tickets.assigneeId),
            inArray(tickets.status, ['OPEN', 'IN_REVIEW']),
          )
        : undefined,
      query.queue === 'mine' ? eq(tickets.createdBy, actor.id) : undefined,
      query.queue === 'overdue'
        ? and(isNull(tickets.pausedAt), lt(tickets.dueAt, new Date()))
        : undefined,
      query.queue === 'due'
        ? and(
            isNull(tickets.pausedAt),
            gt(tickets.dueAt, new Date()),
            lte(tickets.dueAt, new Date(Date.now() + 86400000)),
          )
        : undefined,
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
        .orderBy(
          query.sort === 'oldest'
            ? asc(tickets.createdAt)
            : query.sort === 'deadline'
              ? sql`coalesce(${tickets.dueAt}, '2099-01-01')`
              : desc(tickets.createdAt),
          desc(tickets.id),
        )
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
    return ticket.policy
      ? Object.assign(ticket, permissions(ticket, actor))
      : ticket;
  }
  private version(t: Ticket, version?: number) {
    if ((t.policy || version !== undefined) && t.version !== version)
      throw new ConflictException(
        'This request has changed. Refresh before acting.',
      );
  }
  async changeStatus(
    actor: AuthUser,
    id: string,
    to: TicketStatus,
    dto?: UpdateStatusDto,
  ) {
    const ticket = await this.findAccessible(actor, id);
    this.version(ticket, dto?.version);
    if (ticket.policy) {
      const changes = transition(
        ticket,
        actor,
        to,
        dto?.reason,
        await this.calendar(),
      );
      if (changes.assigneeId) {
        const owner = await this.users.findById(changes.assigneeId);
        if (!owner || owner.suspended || !isStaff(owner.role))
          changes.assigneeId = actor.id;
      }
      await this.db.transaction(async (tx) => {
        await this.guardedUpdate(tx, ticket, changes);
        await this.audit.record(tx, {
          ticketId: id,
          actorId: actor.id,
          action: 'TICKET_STATUS_CHANGED',
          previousState: {
            status: ticket.status,
            assigneeId: ticket.assigneeId,
          },
          newState: { ...changes, reason: dto?.reason },
        });
        await notify(
          tx,
          [ticket.createdBy, changes.assigneeId || ticket.assigneeId].filter(
            (i) => i !== actor.id,
          ),
          id,
          'REQ-' + ticket.number + ' • ' + to.replaceAll('_', ' '),
        );
      });
      await this.stats.invalidate();
      return this.findAccessible(actor, id);
    }
    if (!isStaff(actor.role)) throw new ForbiddenException();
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
    this.version(ticket, dto.version);
    if (ticket.policy) {
      if (
        !permissions(ticket, actor).canResubmit ||
        dto.category ||
        dto.priority
      )
        throw new BadRequestException(
          'Only requested changes can be resubmitted',
        );
      validateAnswers(
        ticket.policy.kind,
        dto.answers ?? ticket.answers ?? undefined,
      );
    }
    if (!ticket.policy && !canResubmit(ticket.status)) {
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
      if (value != null && value !== ticket[key]) {
        (changes as Record<string, unknown>)[key] = value;
        previous[key] = ticket[key];
      }
    }
    if (
      ticket.policy &&
      dto.answers &&
      !isDeepStrictEqual(dto.answers, ticket.answers)
    ) {
      Object.assign(changes, { answers: dto.answers });
      previous.answers = ticket.answers;
    }
    if (Object.keys(changes).length === 0) {
      throw new BadRequestException(
        'Update at least one field before resubmitting',
      );
    }

    const dueAt =
      ticket.pausedAt && ticket.dueAt
        ? resumeDeadline(
            ticket.pausedAt,
            ticket.dueAt,
            new Date(),
            await this.calendar(),
          )
        : ticket.dueAt;
    await this.db.transaction(async (tx) => {
      await this.guardedUpdate(tx, ticket, {
        ...changes,
        status: 'OPEN',
        pausedAt: null,
        dueAt,
      });
      if (ticket.policy)
        await notify(
          tx,
          [ticket.assigneeId],
          id,
          'Resubmitted • REQ-' + ticket.number,
        );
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

  async assign(
    actor: AuthUser,
    id: string,
    assigneeId: string,
    dto?: AssignTicketDto,
  ) {
    const ticket = await this.findAccessible(actor, id);
    this.version(ticket, dto?.version);
    if (
      ticket.policy &&
      (!permissions(ticket, actor).canAssign ||
        !dto?.reason?.trim() ||
        ticket.createdBy === assigneeId)
    )
      throw new BadRequestException(
        'Choose a different staff member and explain the change',
      );
    if (!ticket.policy && !canAssign(ticket.status)) {
      throw new BadRequestException(
        'Only OPEN or IN_REVIEW tickets can be assigned',
      );
    }

    const assignee = await this.users.findById(assigneeId);
    if (!assignee || assignee.suspended || !isStaff(assignee.role)) {
      throw new BadRequestException(
        'Assignee must be an existing manager or admin',
      );
    }
    if (ticket.assigneeId === assigneeId) return ticket;

    await this.db.transaction(async (tx) => {
      await this.guardedUpdate(tx, ticket, { assigneeId });
      if (ticket.policy)
        await notify(tx, [assigneeId], id, 'Assigned • REQ-' + ticket.number);
      await this.audit.record(tx, {
        ticketId: id,
        actorId: actor.id,
        action: 'TICKET_ASSIGNED',
        previousState: { assigneeId: ticket.assigneeId },
        newState: {
          assigneeId,
          ...(dto?.reason ? { reason: dto.reason } : {}),
        },
      });
    });
    return this.findAccessible(actor, id);
  }

  async getAuditTrail(actor: AuthUser, id: string) {
    await this.findAccessible(actor, id);
    return this.audit.findByTicket(id);
  }

  async addComment(actor: AuthUser, id: string, dto: CreateCommentDto) {
    const ticket = await this.findAccessible(actor, id);
    if (dto.internal && (!isStaff(actor.role) || ticket.createdBy === actor.id))
      throw new ForbiddenException();
    const commentId = createId();
    await this.db.transaction(async (tx) => {
      await tx
        .insert(ticketComments)
        .values({
          id: commentId,
          ticketId: id,
          authorId: actor.id,
          body: dto.body,
          internal: dto.internal ?? false,
        });
      if (!dto.internal)
        await this.audit.record(tx, {
          actorId: actor.id,
          ticketId: id,
          action: 'COMMENT_ADDED',
          newState: { commentId },
        });
      const ids = dto.internal
        ? [ticket.assigneeId]
        : [ticket.createdBy, ticket.assigneeId];
      if (isStaff(actor.role)) {
        const mentions = Array.from(
          dto.body.matchAll(/(?:^|\s)@([^\s@]+@[^\s@]+\.[a-zA-Z]{2,})\b/g),
          (m) => m[1],
        ).slice(0, 10);
        if (mentions.length) {
          const staff = await tx
            .select({ id: users.id })
            .from(users)
            .where(
              and(
                inArray(users.email, mentions),
                inArray(users.roles, ['admin', 'manager']),
              ),
            );
          ids.push(...staff.map((u) => u.id));
        }
      }
      await notify(
        tx,
        ids.filter(
          (i) => i !== actor.id && (!dto.internal || i !== ticket.createdBy),
        ),
        id,
        'New comment • REQ-' + ticket.number,
      );
    });
    return {
      id: commentId,
      ticketId: id,
      authorId: actor.id,
      body: dto.body,
    };
  }

  async listComments(actor: AuthUser, id: string) {
    const ticket = await this.findAccessible(actor, id);
    return this.db
      .select({
        id: ticketComments.id,
        authorId: ticketComments.authorId,
        authorName: users.name,
        body: ticketComments.body,
        internal: ticketComments.internal,
        createdAt: ticketComments.createdAt,
      })
      .from(ticketComments)
      .innerJoin(users, eq(users.id, ticketComments.authorId))
      .where(
        and(
          eq(ticketComments.ticketId, id),
          isStaff(actor.role) && ticket.createdBy !== actor.id
            ? undefined
            : eq(ticketComments.internal, false),
        ),
      )
      .orderBy(asc(ticketComments.createdAt), asc(ticketComments.id));
  }

  // Reject stale assignments and edits even when the status has not changed.
  private async guardedUpdate(
    tx: DbTransaction,
    ticket: Ticket,
    set: Partial<typeof tickets.$inferInsert>,
  ) {
    const [result] = await tx
      .update(tickets)
      .set({ ...set, version: ticket.version + 1 })
      .where(
        and(
          eq(tickets.id, ticket.id),
          eq(tickets.status, ticket.status),
          eq(tickets.version, ticket.version),
        ),
      );
    if (result.affectedRows === 0) {
      throw new ConflictException('Ticket was modified by someone else; retry');
    }
  }
}
