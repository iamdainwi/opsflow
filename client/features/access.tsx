'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { http, getErrorMessage } from '@/api';
import { Button } from '@/components/ui/button';
import { LoginForm } from './auth/components/login-form';
import { RegisterForm } from './auth/components/register-form';

const titles = {
  setup: 'Set up your workspace',
  invite: 'Accept invitation',
  forgot: 'Reset your password',
  reset: 'Choose a new password',
  enroll: 'Set up an authenticator',
};
type Flow = keyof typeof titles;
export function Welcome({ register = false }: { register?: boolean }) {
  const status = useQuery({
    queryKey: ['organization'],
    queryFn: async () => (await http.get('/account/setup')).data,
  });
  if (status.isPending) return <p>Opening workspace…</p>;
  if (status.error)
    return (
      <Button onClick={() => status.refetch()}>Reconnect to workspace</Button>
    );
  if (!status.data.configured) return <Access flow="setup" />;
  if (register && status.data.registration) return <RegisterForm />;
  return (
    <div className="grid w-full max-w-sm gap-4">
      <p className="text-center font-semibold">{status.data.company}</p>
      <LoginForm />
      {status.data.registration ? (
        <Link href="/register">Create account</Link>
      ) : (
        <p className="text-center text-sm text-muted-foreground">
          New here? Ask your IT team for an invitation.
        </p>
      )}
    </div>
  );
}
export function Access({ flow }: { flow: Flow }) {
  const cache = useQueryClient();
  const [seed, setSeed] = useState<{ secret: string; enrollment: string }>();
  const submit = useMutation({
    mutationFn: async (form: FormData) => {
      const input = Object.fromEntries(form);
      if (flow === 'invite' || flow === 'reset')
        input.token = window.location.hash.slice(1);
      if (seed) input.enrollment = seed.enrollment;
      const { data } = await http.post(
        '/account/' + (['invite', 'reset'].includes(flow) ? 'accept' : flow),
        input,
      );
      if (flow === 'setup') cache.removeQueries({ queryKey: ['organization'] });
      if (data.secret) setSeed(data);
      return data;
    },
  });
  const done = submit.isSuccess && !submit.data?.secret;
  return (
    <section className="panel w-full max-w-md space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">{titles[flow]}</h1>
      {done ? (
        <div className="grid gap-4" role="status">
          {flow === 'setup' ? (
            <>
              Your administrator account is ready. Add a second factor to sign
              in.
              <Link className="cta" href="/enroll">
                Set up authenticator
              </Link>
            </>
          ) : (
            <>
              {flow === 'enroll' ? (
                <>
                  Save your single-use recovery codes somewhere safe. Wait for
                  the next authenticator code before signing in.
                  <pre className="rounded-lg bg-muted p-4">
                    {submit.data.recovery.join('\n')}
                  </pre>
                </>
              ) : flow === 'forgot' ? (
                'If your account exists and mail delivery is configured, a reset link will arrive shortly.'
              ) : (
                'Your password is set.'
              )}
              <Link className="cta" href="/login">
                Return to sign in
              </Link>
            </>
          )}
        </div>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            submit.mutate(new FormData(e.currentTarget));
          }}
        >
          {flow === 'setup' && (
            <>
              <p className="hint">
                Use the one-time token from your installation. For upgrades use
                your existing administrator credentials.
              </p>
              <label>
                Setup token
                <input required name="token" type="password" minLength={24} />
              </label>
              <label>
                Company name
                <input required name="company" maxLength={100} />
              </label>
              <label>
                Time zone
                <select
                  name="timezone"
                  defaultValue={
                    Intl.DateTimeFormat().resolvedOptions().timeZone
                  }
                >
                  {['UTC', ...Intl.supportedValuesOf('timeZone')].map((z) => (
                    <option key={z}>{z}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          {['setup', 'invite'].includes(flow) && (
            <label>
              Your name
              <input required name="name" maxLength={100} />
            </label>
          )}
          {!['reset', 'invite'].includes(flow) && (
            <label>
              Work email
              <input
                type="email"
                name="email"
                autoComplete="username"
                required
              />
            </label>
          )}
          {flow !== 'forgot' && (
            <label>
              Password
              <input
                type="password"
                name="password"
                required
                minLength={flow === 'enroll' ? 1 : flow === 'setup' ? 8 : 10}
                maxLength={72}
                autoComplete={
                  flow === 'enroll' ? 'current-password' : 'new-password'
                }
              />
            </label>
          )}
          {seed && (
            <>
              <p className="hint">
                Add this setup key to an authenticator app using time-based
                codes.
              </p>
              <code className="break-all rounded-md bg-muted p-3">
                {seed.secret}
              </code>
              <label>
                Six-digit code
                <input
                  name="code"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  required
                />
              </label>
            </>
          )}
          {submit.error && (
            <p className="text-destructive" role="alert">
              {getErrorMessage(submit.error)}
            </p>
          )}
          <Button type="submit" disabled={submit.isPending}>
            {flow === 'setup'
              ? 'Create workspace'
              : flow === 'enroll'
                ? seed
                  ? 'Verify code'
                  : 'Get setup key'
                : flow === 'forgot'
                  ? 'Send reset link'
                  : 'Set password'}
          </Button>
          {flow !== 'setup' && (
            <Link className="text-sm text-primary" href="/login">
              Return to sign in
            </Link>
          )}
        </form>
      )}
    </section>
  );
}
