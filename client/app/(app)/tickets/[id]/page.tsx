import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { TicketDetail } from '@/features/tickets/components/ticket-detail';

export const metadata: Metadata = { title: 'Ticket' };

export default function TicketPage({ params }: PageProps<'/tickets/[id]'>) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <TicketContent params={params} />
    </Suspense>
  );
}

async function TicketContent({
  params,
}: {
  params: PageProps<'/tickets/[id]'>['params'];
}) {
  const { id } = await params;
  return <TicketDetail id={id} />;
}
