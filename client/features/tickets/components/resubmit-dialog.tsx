'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2Icon, RotateCcwIcon } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import {
  getErrorMessage,
  type ResubmitTicketPayload,
  type Ticket,
} from '@/api';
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
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormError } from '@/features/auth/components/form-error';
import { CATEGORY_OPTIONS, PRIORITY_OPTIONS } from '../constants';
import { useResubmitTicket } from '../hooks';
import { ticketSchema, type TicketValues } from '../schemas';

export function ResubmitDialog({ ticket }: { ticket: Ticket }) {
  const [open, setOpen] = useState(false);
  const resubmit = useResubmitTicket(ticket.id);
  const initial: TicketValues = {
    title: ticket.title,
    description: ticket.description ?? '',
    category: ticket.category,
    priority: ticket.priority,
  };
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<TicketValues>({
    resolver: zodResolver(ticketSchema),
    defaultValues: initial,
  });

  const onSubmit = (values: TicketValues) => {
    // The API only accepts a resubmission that actually changes something.
    const changes = (Object.keys(values) as (keyof TicketValues)[]).filter(
      (key) => values[key] !== initial[key],
    );
    if (changes.length === 0) {
      setError('description', {
        message: 'Update the request before resubmitting',
      });
      return;
    }
    const payload = Object.fromEntries(
      changes.map((key) => [key, values[key]]),
    ) as ResubmitTicketPayload;
    resubmit.mutate(payload, { onSuccess: () => setOpen(false) });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          reset(initial);
          resubmit.reset();
        }
      }}
    >
      <DialogTrigger render={<Button />}>
        <RotateCcwIcon /> Edit & resubmit
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Resubmit request</DialogTitle>
          <DialogDescription>
            Address the rejection, then send the ticket back for review.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <FormError
              message={
                resubmit.error ? getErrorMessage(resubmit.error) : undefined
              }
            />
            <Field data-invalid={!!errors.title}>
              <FieldLabel htmlFor="r-title">Title</FieldLabel>
              <Input
                id="r-title"
                aria-invalid={!!errors.title}
                {...register('title')}
              />
              <FieldError errors={[errors.title]} />
            </Field>
            <Field data-invalid={!!errors.description}>
              <FieldLabel htmlFor="r-description">Description</FieldLabel>
              <Textarea
                id="r-description"
                rows={5}
                aria-invalid={!!errors.description}
                {...register('description')}
              />
              <FieldError errors={[errors.description]} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="r-category">Category</FieldLabel>
                <Controller
                  control={control}
                  name="category"
                  render={({ field }) => (
                    <OptionSelect
                      id="r-category"
                      value={field.value}
                      onChange={field.onChange}
                      options={CATEGORY_OPTIONS}
                      className="w-full"
                    />
                  )}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="r-priority">Priority</FieldLabel>
                <Controller
                  control={control}
                  name="priority"
                  render={({ field }) => (
                    <OptionSelect
                      id="r-priority"
                      value={field.value}
                      onChange={field.onChange}
                      options={PRIORITY_OPTIONS}
                      className="w-full"
                    />
                  )}
                />
              </Field>
            </div>
          </FieldGroup>
          <DialogFooter className="mt-4">
            <Button type="submit" disabled={resubmit.isPending}>
              {resubmit.isPending && <Loader2Icon className="animate-spin" />}
              Resubmit
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
