'use client';

import Link from 'next/link';
import { ArrowLeftIcon } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { QueryError } from '@/components/shared/query-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCurrentUser } from '@/features/auth/hooks';
import { useUserDirectory } from '@/features/users/hooks';
import { formatDateTime } from '@/lib/format';
import { CATEGORY_LABEL } from '../constants';
import { useTicket } from '../hooks';
import { AuditTimeline } from './audit-timeline';
import { CommentsPanel } from './comments-panel';
import { PriorityBadge, StatusBadge } from './ticket-badges';
import { TicketActions } from './ticket-actions';

function Meta({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

export function TicketDetail({ id }: { id: string }) {
  const { data: user } = useCurrentUser();
  const ticket = useTicket(id);
  const { nameOf } = useUserDirectory();

  const back = (
    <Button
      variant="ghost"
      size="sm"
      render={<Link href="/tickets" />}
      nativeButton={false}
    >
      <ArrowLeftIcon /> All tickets
    </Button>
  );

  if (ticket.isError) {
    return (
      <>
        <div>{back}</div>
        <QueryError error={ticket.error} retry={() => ticket.refetch()} />
      </>
    );
  }
  if (!ticket.data || !user) {
    return <Skeleton className="h-64 w-full" />;
  }

  const t = ticket.data;

  return (
    <>
      <div>{back}</div>
      <PageHeader
        title={t.title}
        description={`Opened ${formatDateTime(t.createdAt)}`}
        actions={<TicketActions ticket={t} user={user} />}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap">
                {t.description || 'No description.'}
              </p>
            </CardContent>
          </Card>
          <Tabs defaultValue="comments">
            <TabsList>
              <TabsTrigger value="comments">Comments</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
            </TabsList>
            <TabsContent value="comments" className="pt-4">
              <CommentsPanel ticketId={t.id} />
            </TabsContent>
            <TabsContent value="history" className="pt-4">
              <AuditTimeline ticketId={t.id} />
            </TabsContent>
          </Tabs>
        </div>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-4">
              <Meta label="Status">
                <StatusBadge status={t.status} />
              </Meta>
              <Meta label="Priority">
                <PriorityBadge priority={t.priority} />
              </Meta>
              <Meta label="Category">{CATEGORY_LABEL(t.category)}</Meta>
              <Meta label="Requester">{nameOf(t.createdBy) ?? '—'}</Meta>
              <Meta label="Assignee">
                {t.assigneeId
                  ? (nameOf(t.assigneeId) ?? 'Assigned')
                  : 'Unassigned'}
              </Meta>
              <Meta label="Updated">{formatDateTime(t.updatedAt)}</Meta>
            </dl>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
