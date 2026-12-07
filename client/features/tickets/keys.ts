import type { ListTicketsParams } from '@/api';

export const ticketKeys = {
  all: ['tickets'] as const,
  lists: () => [...ticketKeys.all, 'list'] as const,
  list: (params: ListTicketsParams) => [...ticketKeys.lists(), params] as const,
  detail: (id: string) => [...ticketKeys.all, 'detail', id] as const,
  audit: (id: string) => [...ticketKeys.all, 'audit', id] as const,
  comments: (id: string) => [...ticketKeys.all, 'comments', id] as const,
  stats: () => [...ticketKeys.all, 'stats'] as const,
};
