'use client';

import type { AuditEntry } from '@/api';
import { QueryError } from '@/components/shared/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { useUserDirectory } from '@/features/users/hooks';
import { formatDateTime, humanize } from '@/lib/format';
import { useTicketAudit } from '../hooks';

function describe(
  entry: AuditEntry,
  nameOf: (id?: string | null, plain?: boolean) => string | undefined,
) {
  const prev = entry.previousState ?? {};
  const next = entry.newState ?? {};

  switch (entry.action) {
    case 'TICKET_CREATED':
      return 'created the ticket';
    case 'TICKET_STATUS_CHANGED':
      return `changed the status from ${humanize(String(prev.status))} to ${humanize(String(next.status))}`;
    case 'TICKET_ASSIGNED': {
      const to = nameOf(next.assigneeId as string, true) ?? 'a reviewer';
      return prev.assigneeId
        ? `reassigned the ticket to ${to}`
        : `assigned the ticket to ${to}`;
    }
    case 'TICKET_RESUBMITTED': {
      const fields = Object.keys(next).filter((key) => key !== 'status');
      return `resubmitted the ticket (updated ${fields.map(humanize).join(', ').toLowerCase()})`;
    }
    case 'COMMENT_ADDED':
      return 'added a comment';
    case 'ATTACHMENT_ADDED':
      return 'attached a file';
    case 'ATTACHMENT_REMOVED':
      return 'removed a file';
    case 'POLICY_CHANGED':
      return 'updated routing';
    case 'ACCOUNT_CHANGED':
      return 'updated an account';
    case 'USER_ROLE_CHANGED':
      return `changed a role to ${humanize(String(next.role))}`;
  }
}

export function AuditTimeline({ ticketId }: { ticketId: string }) {
  const audit = useTicketAudit(ticketId);
  const { nameOf } = useUserDirectory();

  if (audit.isError)
    return <QueryError error={audit.error} retry={() => audit.refetch()} />;
  if (!audit.data) return <Skeleton className="h-24 w-full" />;

  return (
    <ol className="space-y-4 border-l pl-4">
      {audit.data.map((entry) => (
        <li key={entry.id} className="relative text-sm">
          <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-border" />
          <p>
            <span className="font-medium">{entry.actorName}</span>{' '}
            {describe(entry, nameOf)}
          </p>
          {typeof entry.newState?.reason === 'string' && (
            <p className="my-2 whitespace-pre-wrap">{entry.newState.reason}</p>
          )}
          <time className="text-xs text-muted-foreground">
            {formatDateTime(entry.createdAt)}
          </time>
        </li>
      ))}
    </ol>
  );
}
