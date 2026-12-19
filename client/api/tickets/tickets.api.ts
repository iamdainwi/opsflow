import { http } from '../client';
import type { TicketStatus } from '../common/enums';
import type {
  AuditEntry,
  CreateTicketPayload,
  ListTicketsParams,
  Paginated,
  ResubmitTicketPayload,
  Ticket,
  TicketComment,
  TicketStats,
} from './tickets.types';

export const ticketsApi = {
  list: (params: ListTicketsParams = {}) =>
    http.get<Paginated<Ticket>>('/tickets', { params }).then((r) => r.data),
  get: (id: string) => http.get<Ticket>(`/tickets/${id}`).then((r) => r.data),
  create: (payload: CreateTicketPayload) =>
    http.post<Ticket>('/tickets', payload).then((r) => r.data),
  changeStatus: (id: string, status: TicketStatus) =>
    http.patch<Ticket>(`/tickets/${id}/status`, { status }).then((r) => r.data),
  assign: (id: string, assigneeId: string) =>
    http
      .patch<Ticket>(`/tickets/${id}/assign`, { assigneeId })
      .then((r) => r.data),
  resubmit: (id: string, payload: ResubmitTicketPayload) =>
    http.patch<Ticket>(`/tickets/${id}/resubmit`, payload).then((r) => r.data),
  audit: (id: string) =>
    http.get<AuditEntry[]>(`/tickets/${id}/audit`).then((r) => r.data),
  comments: (id: string) =>
    http.get<TicketComment[]>(`/tickets/${id}/comments`).then((r) => r.data),
  addComment: (id: string, body: string, internal = false) =>
    http
      .post(`/tickets/${id}/comments`, { body, internal })
      .then((r) => r.data),
  stats: () => http.get<TicketStats>('/tickets/stats').then((r) => r.data),
};
