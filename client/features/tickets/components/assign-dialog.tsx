'use client';

import { useState } from 'react';
import { Loader2Icon, UserPlusIcon } from 'lucide-react';
import { isStaff, type Ticket } from '@/api';
import { OptionSelect } from '@/components/shared/option-select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useUserDirectory } from '@/features/users/hooks';
import { humanize } from '@/lib/format';
import { useAssignTicket } from '../hooks';

export function AssignDialog({ ticket }: { ticket: Ticket }) {
  const [open, setOpen] = useState(false);
  const [assigneeId, setAssigneeId] = useState<string | null>(
    ticket.assigneeId,
  );
  const { users } = useUserDirectory();
  const assign = useAssignTicket(ticket.id);

  const reviewers = users
    .filter((u) => isStaff(u.role))
    .map((u) => ({ value: u.id, label: `${u.name} (${humanize(u.role)})` }));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setAssigneeId(ticket.assigneeId);
      }}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        <UserPlusIcon /> {ticket.assigneeId ? 'Reassign' : 'Assign'}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign ticket</DialogTitle>
          <DialogDescription>
            Choose the manager or admin who will review it.
          </DialogDescription>
        </DialogHeader>
        <OptionSelect
          value={assigneeId}
          onChange={setAssigneeId}
          options={reviewers}
          placeholder="Select a reviewer"
          className="w-full"
        />
        <DialogFooter>
          <Button
            disabled={
              !assigneeId ||
              assigneeId === ticket.assigneeId ||
              assign.isPending
            }
            onClick={() =>
              assigneeId &&
              assign.mutate(assigneeId, { onSuccess: () => setOpen(false) })
            }
          >
            {assign.isPending && <Loader2Icon className="animate-spin" />}
            Assign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
