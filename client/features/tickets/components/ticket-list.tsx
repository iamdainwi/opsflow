'use client';

import { useState } from 'react';
import { toast } from 'sonner';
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
  const [views, showViews] = useState<string[]>([]);
  const storeKey = 'request-views-' + user?.id;
  const readViews = () =>
    JSON.parse(localStorage.getItem(storeKey) || '[]') as string[];
  const query = useTickets({
    ...rest,
    assigneeId: mine && user ? user.id : undefined,
  });

  return (
    <>
      <PageHeader
        title={
          filters.queue === 'review'
            ? 'My approvals'
            : filters.queue === 'mine'
              ? 'My requests'
              : filters.queue === 'overdue'
                ? 'Overdue requests'
                : 'Requests'
        }
        description={
          staff
            ? 'All requests across the organization.'
            : 'Requests you have raised.'
        }
        actions={
          <Button render={<Link href="/tickets/new" />} nativeButton={false}>
            <PlusIcon /> New request
          </Button>
        }
      />
      {staff && (
        <nav
          aria-label="Request queues"
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          {(
            [
              ['', 'All requests'],
              ['mine', 'My requests'],
              ['pending', 'Pending review'],
              ['unassigned', 'Unassigned'],
              ['due', 'Due soon'],
              ['overdue', 'Overdue'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              className={
                (!filters.mine && (filters.queue || '') === key
                  ? 'bg-primary/10 font-medium text-primary'
                  : 'text-muted-foreground hover:text-primary') +
                ' rounded-md px-3 py-2'
              }
              onClick={() =>
                update({
                  queue: key || undefined,
                  mine: undefined,
                  status: undefined,
                })
              }
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          update({
            q: String(new FormData(e.currentTarget).get('q') || '').trim(),
          });
        }}
      >
        <input
          className="control max-w-sm"
          key={filters.q}
          name="q"
          defaultValue={filters.q}
          placeholder="Search by title or REQ number"
          aria-label="Search requests"
        />
        <Button variant="outline" type="submit">
          Search
        </Button>
        <select
          className="control max-w-40"
          aria-label="Sort requests"
          value={filters.sort || 'newest'}
          onChange={(e) => update({ sort: e.target.value })}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="deadline">Next deadline</option>
        </select>
        <Button
          type="button"
          variant="ghost"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.href);
              toast.success('Copied link');
            } catch {
              toast.error('Copy the URL from your browser');
            }
          }}
        >
          Copy view link
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            const saved = Array.from(
              new Set([location.search, ...readViews()]),
            ).slice(0, 12);
            localStorage.setItem(storeKey, JSON.stringify(saved));
            showViews(saved);
            toast.success('View saved on this device');
          }}
        >
          Save view
        </Button>
        <details
          onToggle={(e) => {
            if (e.currentTarget.open) showViews(readViews());
          }}
          className="w-full text-sm"
        >
          <summary className="cursor-pointer text-muted-foreground">
            Saved views
          </summary>
          {views.map((v) => (
            <div className="flex gap-3 py-1" key={v}>
              <Link href={'/tickets' + v}>
                {Array.from(
                  new URLSearchParams(v),
                  ([k, v]) => k + ' = ' + v,
                ).join(' · ') || 'All requests'}
              </Link>
              <button
                type="button"
                onClick={() => {
                  const next = views.filter((s) => s !== v);
                  localStorage.setItem(storeKey, JSON.stringify(next));
                  showViews(next);
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </details>
      </form>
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
