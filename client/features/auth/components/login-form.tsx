'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2Icon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { getErrorMessage } from '@/api';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { safeRedirectPath } from '@/lib/format';
import { useLogin } from '../hooks';
import { loginSchema, type LoginValues } from '../schemas';
import { FormError } from './form-error';

export function LoginForm() {
  const redirectTo = safeRedirectPath(useSearchParams().get('next'));
  const login = useLogin(redirectTo);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign in to OpsFlow</CardTitle>
        <CardDescription>Use your work email and password.</CardDescription>
      </CardHeader>
      <form
        onSubmit={handleSubmit((values) =>
          login.mutate(
            values.code
              ? values
              : { email: values.email, password: values.password },
          ),
        )}
        noValidate
      >
        <CardContent>
          <FieldGroup>
            <FormError
              message={login.error ? getErrorMessage(login.error) : undefined}
            />
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                aria-invalid={!!errors.email}
                {...register('email')}
              />
              <FieldError errors={[errors.email]} />
            </Field>
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                {...register('password')}
              />
              <FieldError errors={[errors.password]} />
            </Field>
            <Field>
              <FieldLabel htmlFor="code">
                Authenticator or recovery code
              </FieldLabel>
              <Input
                id="code"
                autoComplete="one-time-code"
                placeholder="If enabled"
                {...register('code')}
              />
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex-col gap-3">
          <Button type="submit" className="w-full" disabled={login.isPending}>
            {login.isPending && <Loader2Icon className="animate-spin" />}
            Sign in
          </Button>
          <div className="flex flex-wrap justify-center gap-3 text-sm text-primary">
            <Link href="/forgot">Forgot password?</Link>
            <Link href="/enroll">Set up authenticator</Link>
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
