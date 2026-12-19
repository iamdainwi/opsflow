import type {
  AuditAction,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from '../common/enums';

import type { components } from '../generated';
export type Policy = components['schemas']['PolicyDto'] & { id: number };
export interface Ticket {
  number?: number;
  policy?: Policy;
  answers?: Record<string, string>;
  actions?: TicketStatus[];
  canAssign?: boolean;
  canResubmit?: boolean;
  version?: number;
  dueAt?: string;
  pausedAt?: string;
  id: string;
  title: string;
  description: string | null;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  createdBy: string;
  assigneeId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number };
}

export interface ListTicketsParams {
  q?: string;
  queue?: string;
  sort?: string;
  page?: number;
  limit?: number;
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: TicketCategory;
  assigneeId?: string;
}

export type CreateTicketPayload = components['schemas']['CreateTicketDto'];

export type ResubmitTicketPayload = components['schemas']['ResubmitTicketDto'];

export interface AuditEntry {
  id: string;
  action: AuditAction;
  actorId: string;
  actorName: string;
  previousState: Record<string, unknown> | null;
  newState: Record<string, unknown> | null;
  createdAt: string;
}

export interface TicketComment {
  internal?: boolean;
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface TicketStats {
  total: number;
  byStatus: Record<TicketStatus, number>;
  byPriority: Record<TicketPriority, number>;
  avgResolutionSeconds: number | null;
  generatedAt: string;
}
