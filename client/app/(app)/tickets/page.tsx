import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { TicketList } from '@/features/tickets/components/ticket-list';

export const metadata: Metadata = { title: 'Tickets' };

export default function TicketsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <TicketList />
    </Suspense>
  );
}
