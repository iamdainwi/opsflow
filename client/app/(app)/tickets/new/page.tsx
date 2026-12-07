import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { TicketForm } from '@/features/tickets/components/ticket-form';

export const metadata: Metadata = { title: 'New ticket' };

export default function NewTicketPage() {
  return (
    <>
      <PageHeader
        title="New ticket"
        description="Tell us what you need and who should look at it."
      />
      <TicketForm />
    </>
  );
}
