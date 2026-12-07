'use client';

import { Loader2Icon } from 'lucide-react';
import type { Ticket, User } from '@/api';
import { Button } from '@/components/ui/button';
import { useChangeStatus } from '../hooks';
import {
  availableTransitions,
  canAssign,
  canResubmit,
  TRANSITION_LABEL,
} from '../workflow';
import { AssignDialog } from './assign-dialog';
import { ResubmitDialog } from './resubmit-dialog';

export function TicketActions({
  ticket,
  user,
}: {
  ticket: Ticket;
  user: User;
}) {
  const changeStatus = useChangeStatus(ticket.id);
  const transitions = availableTransitions(ticket, user);
  const showAssign = canAssign(ticket, user.role);
  const showResubmit = canResubmit(ticket, user);

  if (!transitions.length && !showAssign && !showResubmit) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {showResubmit && <ResubmitDialog ticket={ticket} />}
      {showAssign && <AssignDialog ticket={ticket} />}
      {transitions.map((to) => (
        <Button
          key={to}
          variant={
            to === 'REJECTED'
              ? 'destructive'
              : to === 'APPROVED'
                ? 'default'
                : 'outline'
          }
          disabled={changeStatus.isPending}
          onClick={() => changeStatus.mutate(to)}
        >
          {changeStatus.isPending && changeStatus.variables === to && (
            <Loader2Icon className="animate-spin" />
          )}
          {TRANSITION_LABEL[to]}
        </Button>
      ))}
    </div>
  );
}
