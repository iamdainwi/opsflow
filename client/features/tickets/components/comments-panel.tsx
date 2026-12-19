'use client';

import { useState } from 'react';
import { Loader2Icon } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { QueryError } from '@/components/shared/query-error';
import { formatDateTime } from '@/lib/format';
import { useAddComment, useTicketComments } from '../hooks';

export function CommentsPanel({
  ticketId,
  staff,
}: {
  ticketId: string;
  staff?: boolean;
}) {
  const [internal, setInternal] = useState(false);
  const comments = useTicketComments(ticketId);
  const add = useAddComment(ticketId, staff && internal);
  const { register, handleSubmit, reset, control } = useForm<{ body: string }>({
    defaultValues: { body: '' },
  });
  const empty = !useWatch({ control, name: 'body' }).trim();

  return (
    <div className="space-y-4">
      {comments.isError ? (
        <QueryError error={comments.error} retry={() => comments.refetch()} />
      ) : !comments.data ? (
        <Skeleton className="h-16 w-full" />
      ) : comments.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
      ) : (
        <ul className="space-y-3">
          {comments.data.map((comment) => (
            <li key={comment.id} className="rounded-lg border p-3">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium">
                  {comment.authorName}
                  {comment.internal ? ' · Staff only' : ''}
                </span>
                <time className="text-xs text-muted-foreground">
                  {formatDateTime(comment.createdAt)}
                </time>
              </div>
              <p className="mt-1 text-sm whitespace-pre-wrap break-words">
                {comment.body}
              </p>
            </li>
          ))}
        </ul>
      )}
      <form
        className="space-y-2"
        onSubmit={handleSubmit(({ body }) =>
          add.mutate(body.trim(), { onSuccess: () => reset() }),
        )}
      >
        <Textarea
          rows={3}
          placeholder="Write a comment…"
          aria-label="Comment"
          maxLength={5000}
          {...register('body')}
        />
        {staff && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={internal}
              onChange={(e) => setInternal(e.target.checked)}
            />{' '}
            Private staff note · Mention staff with @name@company.com
          </label>
        )}
        <Button type="submit" disabled={empty || add.isPending}>
          {add.isPending && <Loader2Icon className="animate-spin" />}
          Comment
        </Button>
      </form>
    </div>
  );
}
