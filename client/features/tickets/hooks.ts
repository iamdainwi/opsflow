'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  getErrorMessage,
  ticketsApi,
  type CreateTicketPayload,
  type ListTicketsParams,
  type ResubmitTicketPayload,
  type TicketStatus,
} from '@/api';
import { ticketKeys } from './keys';

export const useTickets = (params: ListTicketsParams) =>
  useQuery({
    queryKey: ticketKeys.list(params),
    queryFn: () => ticketsApi.list(params),
    placeholderData: keepPreviousData,
  });

export const useTicket = (id: string) =>
  useQuery({
    queryKey: ticketKeys.detail(id),
    queryFn: () => ticketsApi.get(id),
  });

export const useTicketAudit = (id: string) =>
  useQuery({
    queryKey: ticketKeys.audit(id),
    queryFn: () => ticketsApi.audit(id),
  });

export const useTicketComments = (id: string) =>
  useQuery({
    queryKey: ticketKeys.comments(id),
    queryFn: () => ticketsApi.comments(id),
  });

export const useTicketStats = () =>
  useQuery({
    queryKey: ticketKeys.stats(),
    queryFn: ticketsApi.stats,
    staleTime: 0,
  });

// Everything a ticket write can change: the ticket, its history, lists and dashboard totals.
function useInvalidateTicket(id?: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ticketKeys.lists() }),
      queryClient.invalidateQueries({ queryKey: ticketKeys.stats() }),
      queryClient.invalidateQueries({ queryKey: ['report'] }),
      ...(id
        ? [
            queryClient.invalidateQueries({ queryKey: ticketKeys.detail(id) }),
            queryClient.invalidateQueries({ queryKey: ticketKeys.audit(id) }),
          ]
        : []),
    ]);
}

export function useCreateTicket() {
  const router = useRouter();
  const invalidate = useInvalidateTicket();

  return useMutation({
    mutationFn: (payload: CreateTicketPayload) => ticketsApi.create(payload),
    onSuccess: async (ticket) => {
      await invalidate();
      toast.success('Ticket created');
      router.push(`/tickets/${ticket.id}`);
    },
  });
}

export function useChangeStatus(id: string) {
  const invalidate = useInvalidateTicket(id);

  return useMutation({
    mutationFn: (status: TicketStatus) => ticketsApi.changeStatus(id, status),
    onSuccess: async (ticket) => {
      await invalidate();
      toast.success(
        `Status changed to ${ticket.status.replaceAll('_', ' ').toLowerCase()}`,
      );
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useAssignTicket(id: string) {
  const invalidate = useInvalidateTicket(id);

  return useMutation({
    mutationFn: (assigneeId: string) => ticketsApi.assign(id, assigneeId),
    onSuccess: async () => {
      await invalidate();
      toast.success('Ticket assigned');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useResubmitTicket(id: string) {
  const invalidate = useInvalidateTicket(id);

  return useMutation({
    mutationFn: (payload: ResubmitTicketPayload) =>
      ticketsApi.resubmit(id, payload),
    onSuccess: async () => {
      await invalidate();
      toast.success('Ticket resubmitted');
    },
  });
}

export function useAddComment(id: string, internal = false) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: string) =>
      internal
        ? ticketsApi.addComment(id, body, true)
        : ticketsApi.addComment(id, body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ticketKeys.comments(id) }),
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
