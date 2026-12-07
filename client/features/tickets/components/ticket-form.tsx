'use client';

import Link from 'next/link';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2Icon } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { getErrorMessage } from '@/api';
import { OptionSelect } from '@/components/shared/option-select';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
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
import { useCreateTicket } from '../hooks';
import { ticketSchema, type TicketValues } from '../schemas';

export function TicketForm() {
  const create = useCreateTicket();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<TicketValues>({
    resolver: zodResolver(ticketSchema),
    defaultValues: { title: '', description: '', priority: 'MEDIUM' },
  });

  return (
    <Card className="max-w-2xl">
      <form
        onSubmit={handleSubmit((values) => create.mutate(values))}
        noValidate
      >
        <CardContent>
          <FieldGroup>
            <FormError
              message={create.error ? getErrorMessage(create.error) : undefined}
            />
            <Field data-invalid={!!errors.title}>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input
                id="title"
                aria-invalid={!!errors.title}
                {...register('title')}
              />
              <FieldError errors={[errors.title]} />
            </Field>
            <Field data-invalid={!!errors.description}>
              <FieldLabel htmlFor="description">Description</FieldLabel>
              <Textarea
                id="description"
                rows={6}
                aria-invalid={!!errors.description}
                {...register('description')}
              />
              <FieldError errors={[errors.description]} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!errors.category}>
                <FieldLabel htmlFor="category">Category</FieldLabel>
                <Controller
                  control={control}
                  name="category"
                  render={({ field }) => (
                    <OptionSelect
                      id="category"
                      value={field.value}
                      onChange={field.onChange}
                      options={CATEGORY_OPTIONS}
                      placeholder="Choose a category"
                      invalid={!!errors.category}
                      className="w-full"
                    />
                  )}
                />
                <FieldError errors={[errors.category]} />
              </Field>
              <Field>
                <FieldLabel htmlFor="priority">Priority</FieldLabel>
                <Controller
                  control={control}
                  name="priority"
                  render={({ field }) => (
                    <OptionSelect
                      id="priority"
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
        </CardContent>
        <CardFooter className="gap-2">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending && <Loader2Icon className="animate-spin" />}
            Submit request
          </Button>
          <Button
            variant="ghost"
            render={<Link href="/tickets" />}
            nativeButton={false}
          >
            Cancel
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
