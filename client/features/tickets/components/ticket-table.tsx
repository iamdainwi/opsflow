'use client';

import Link from 'next/link';
import type { Ticket } from '@/api';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useUserDirectory } from '@/features/users/hooks';
import { formatDate } from '@/lib/format';
import { CATEGORY_LABEL } from '../constants';
import { PriorityBadge, StatusBadge } from './ticket-badges';

export function TicketTable({
  tickets,
  showPeople,
}: {
  tickets: Ticket[];
  showPeople: boolean;
}) {
  const { nameOf } = useUserDirectory();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Title</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Priority</TableHead>
          <TableHead>Category</TableHead>
          {showPeople && <TableHead>Requester</TableHead>}
          <TableHead>Assignee</TableHead>
          <TableHead>Created</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tickets.map((ticket) => (
          <TableRow key={ticket.id}>
            <TableCell className="max-w-72 truncate font-medium">
              <Link href={`/tickets/${ticket.id}`} className="hover:underline">
                {ticket.title}
              </Link>
            </TableCell>
            <TableCell>
              <StatusBadge status={ticket.status} />
            </TableCell>
            <TableCell>
              <PriorityBadge priority={ticket.priority} />
            </TableCell>
            <TableCell>{CATEGORY_LABEL(ticket.category)}</TableCell>
            {showPeople && (
              <TableCell>{nameOf(ticket.createdBy) ?? '—'}</TableCell>
            )}
            <TableCell>
              {ticket.assigneeId
                ? (nameOf(ticket.assigneeId) ?? 'Assigned')
                : 'Unassigned'}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {formatDate(ticket.createdAt)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
