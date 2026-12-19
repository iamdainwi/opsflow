'use client';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  http,
  getErrorMessage,
  isStaff,
  type Ticket,
  type TicketStatus,
} from '@/api';
import { useUserDirectory } from '@/features/users/hooks';
import { TRANSITION_LABEL } from '../workflow';
import { Answers } from './catalog';

export function RequestActions({ ticket: t }: { ticket: Ticket }) {
  const cache = useQueryClient();
  const { users } = useUserDirectory();
  const [action, choose] = useState<TicketStatus | 'resubmit' | 'assign'>();
  const label = (a: typeof action) =>
    a === 'resubmit'
      ? 'Edit and resubmit'
      : a === 'assign'
        ? 'Reassign'
        : a === 'CLOSED'
          ? 'Confirm delivery'
          : a === 'IN_FULFILLMENT' && t.status === 'FULFILLED'
            ? 'Report an issue'
            : a
              ? TRANSITION_LABEL[a]
              : '';
  const mutation = useMutation({
    mutationFn: async (form: FormData) => {
      const { title, description, ...answers } = Object.fromEntries(form);
      const payload =
        action === 'resubmit'
          ? { title, description, answers }
          : action === 'assign'
            ? answers
            : { status: action, ...answers };
      const path =
        action === 'assign' || action === 'resubmit' ? action : 'status';
      await http.patch('/tickets/' + t.id + '/' + path, {
        ...payload,
        version: t.version,
      });
    },
    onSuccess: () => choose(undefined),
    onSettled: () => cache.invalidateQueries(),
  });
  const actions = [
    ...(t.actions ?? []),
    ...(t.canAssign ? ['assign' as const] : []),
    ...(t.canResubmit ? ['resubmit' as const] : []),
  ];
  const required =
    action &&
    ([
      'REJECTED',
      'CANCELLED',
      'CHANGES_REQUESTED',
      'FULFILLED',
      'assign',
    ].includes(action) ||
      (action === 'IN_FULFILLMENT' && t.status === 'FULFILLED'));
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <Button
          key={a}
          variant={
            a === 'REJECTED' || a === 'CANCELLED'
              ? 'destructive'
              : a === 'assign' || a === 'CHANGES_REQUESTED'
                ? 'outline'
                : 'default'
          }
          onClick={() => {
            mutation.reset();
            choose(a);
          }}
        >
          {label(a)}
        </Button>
      ))}
      <Dialog
        open={!!action}
        onOpenChange={(open) => {
          if (!open) choose(undefined);
        }}
      >
        <DialogContent className="max-h-[90svh] overflow-auto">
          <DialogTitle>{label(action)}</DialogTitle>
          <DialogDescription>
            REQ-{t.number} · {t.title}
          </DialogDescription>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate(new FormData(e.currentTarget));
            }}
          >
            {action === 'resubmit' ? (
              <>
                <label>
                  Summary
                  <input required name="title" defaultValue={t.title} />
                </label>
                <Answers kind={t.policy!.kind} answers={t.answers} />
                <label>
                  Justification
                  <textarea
                    required
                    name="description"
                    defaultValue={t.description ?? ''}
                  />
                </label>
              </>
            ) : (
              <>
                {action === 'assign' && (
                  <label>
                    New assignee
                    <select required name="assigneeId">
                      <option value="">Choose staff</option>
                      {users
                        .filter(
                          (u) =>
                            isStaff(u.role) &&
                            !u.suspended &&
                            u.id !== t.createdBy &&
                            u.id !== t.assigneeId,
                        )
                        .map((u) => (
                          <option value={u.id} key={u.id}>
                            {u.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <label>
                  {action === 'FULFILLED'
                    ? 'Completion note'
                    : required
                      ? 'Reason'
                      : 'Note (optional)'}
                  <textarea
                    name="reason"
                    maxLength={2000}
                    required={required}
                    rows={3}
                  />
                </label>
                <p className="hint">
                  This action and note will be visible to the requester.
                </p>
              </>
            )}
            {mutation.error && (
              <p role="alert" className="text-destructive">
                {getErrorMessage(mutation.error)}
              </p>
            )}
            <Button type="submit" disabled={mutation.isPending}>
              Confirm
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
