'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type ListTicketsParams,
} from '@/api';

export const PAGE_SIZE = 20;

const pick = <T extends string>(values: readonly T[], raw: string | null) =>
  values.find((v) => v === raw);

export interface ListFilters extends ListTicketsParams {
  mine?: boolean;
}

// The URL is the source of truth, so filtered views can be bookmarked and shared.
export function useListParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const page = Number(searchParams.get('page'));
  const filters: ListFilters = {
    page: Number.isInteger(page) && page > 0 ? page : 1,
    limit: PAGE_SIZE,
    q: searchParams.get('q') || undefined,
    sort: pick(['oldest', 'newest', 'deadline'], searchParams.get('sort')),
    queue: pick(
      ['pending', 'mine', 'due', 'overdue', 'review', 'unassigned'],
      searchParams.get('queue'),
    ),
    status: pick(TICKET_STATUSES, searchParams.get('status')),
    priority: pick(TICKET_PRIORITIES, searchParams.get('priority')),
    category: pick(TICKET_CATEGORIES, searchParams.get('category')),
    mine: searchParams.get('mine') === '1',
  };

  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in patch)) next.delete('page');
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };

  return { filters, update };
}
