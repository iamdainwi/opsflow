'use client';

import Link from 'next/link';
import { PlusIcon, TicketIcon } from 'lucide-react';
import { isStaff } from '@/api';
import { PageHeader } from '@/components/layout/page-header';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { QueryError } from '@/components/shared/query-error';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useCurrentUser } from '@/features/auth/hooks';
import { useTickets } from '../hooks';
import { TicketFilters } from './ticket-filters';
import { TicketTable } from './ticket-table';
import { PAGE_SIZE, useListParams } from './use-list-params';

export function TicketList() {
  const { data: user } = useCurrentUser();
  const { filters, update } = useListParams();
  const staff = !!user && isStaff(user.role);

  const { mine, ...rest } = filters;
  const query = useTickets({
    ...rest,
    assigneeId: mine && user ? user.id : undefined,
  });

  return (
    <>
      <PageHeader
        title="Tickets"
        description={
          staff
            ? 'All requests across the organization.'
            : 'Requests you have raised.'
        }
        actions={
          <Button render={<Link href="/tickets/new" />} nativeButton={false}>
            <PlusIcon /> New ticket
          </Button>
        }
      />
      <TicketFilters filters={filters} onChange={update} showMine={staff} />

      {query.isError ? (
        <QueryError error={query.error} retry={() => query.refetch()} />
      ) : !query.data ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : query.data.data.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-16 text-center">
          <TicketIcon className="size-8 text-muted-foreground" />
          <p className="font-medium">No tickets found</p>
          <p className="text-sm text-muted-foreground">
            Try changing the filters, or raise a new request.
          </p>
        </div>
      ) : (
        <div className="space-y-3" aria-busy={query.isFetching}>
          <div className="rounded-lg border">
            <TicketTable tickets={query.data.data} showPeople={staff} />
          </div>
          <PaginationBar
            page={query.data.meta.page}
            limit={PAGE_SIZE}
            total={query.data.meta.total}
            onPageChange={(page) => update({ page: String(page) })}
          />
        </div>
      )}
    </>
  );
}
