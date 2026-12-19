'use client';

import { useRouter } from 'next/navigation';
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
import { RequestActions } from './request-actions';
import { Attachments } from './attachments';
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

  const router = useRouter();
  const back = (
    <Button
      variant="ghost"
      size="sm"
      render={
        <Link
          href="/tickets"
          onClick={(e) => {
            const path = sessionStorage.getItem('request-list');
            if (path?.startsWith('/tickets?')) {
              e.preventDefault();
              router.push(path);
            }
          }}
        />
      }
      nativeButton={false}
    >
      <ArrowLeftIcon /> All requests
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
        description={`${t.number ? 'REQ-' + String(t.number).padStart(6, '0') + ' · ' : ''}Opened ${formatDateTime(t.createdAt)}`}
        actions={
          t.policy ? (
            <RequestActions ticket={t} />
          ) : (
            <TicketActions ticket={t} user={user} />
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm">
        <StatusBadge status={t.status} />
        <span>
          {t.status === 'CHANGES_REQUESTED'
            ? 'The requester needs to update this request.'
            : t.status === 'FULFILLED'
              ? 'Awaiting confirmation from the requester.'
              : t.status === 'IN_FULFILLMENT' ||
                  (t.status === 'APPROVED' && t.policy)
                ? 'IT is responsible for delivery.'
                : t.status === 'OPEN' || t.status === 'IN_REVIEW'
                  ? 'Waiting for a reviewer.'
                  : 'No further action required.'}
        </span>
        {t.dueAt && !t.pausedAt && (
          <span className="ml-auto text-muted-foreground">
            Due {formatDateTime(t.dueAt)}
          </span>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-wrap break-words">
                {t.description || 'No description.'}
              </p>
            </CardContent>
          </Card>
          {t.answers && (
            <div className="panel grid gap-4 sm:grid-cols-2">
              {Object.entries(t.answers)
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <p className="hint">{k}</p>
                    <p className="break-words">{v}</p>
                  </div>
                ))}
            </div>
          )}
          <Attachments
            ticketId={id}
            admin={user.role === 'admin'}
            userId={user.id}
          />
          <Tabs defaultValue="comments">
            <TabsList>
              <TabsTrigger value="comments">Comments</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
            </TabsList>
            <TabsContent value="comments" className="pt-4">
              <CommentsPanel
                staff={user.role !== 'employee' && t.createdBy !== user.id}
                ticketId={t.id}
              />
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
              <Meta label="Priority">
                <PriorityBadge priority={t.priority} />
              </Meta>
              <Meta label="Category">
                {t.policy?.kind ?? CATEGORY_LABEL(t.category)}
              </Meta>
              <Meta label="Requester">{nameOf(t.createdBy) ?? '—'}</Meta>
              <Meta label="Assignee">
                {t.assigneeId
                  ? (nameOf(t.assigneeId) ?? 'Assigned')
                  : 'Unassigned'}
              </Meta>
              {t.dueAt && (
                <Meta label="Deadline">
                  {t.pausedAt ? 'Paused' : formatDateTime(t.dueAt)}
                </Meta>
              )}
              <Meta label="Updated">{formatDateTime(t.updatedAt)}</Meta>
            </dl>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
