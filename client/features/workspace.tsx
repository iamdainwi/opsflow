'use client';
import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/page-header';
import {
  http,
  getErrorMessage,
  isStaff,
  TICKET_PRIORITIES,
  type User,
  type Policy,
} from '@/api';
import { formatDateTime, humanize } from '@/lib/format';
import { useCatalog } from './tickets/components/catalog';
import { useUsers } from './users/hooks';
import { useCurrentUser, useLogout } from './auth/hooks';

function useSave<T, R>(fn: (v: T) => Promise<R>) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success('Saved');
      void cache.invalidateQueries();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
}
function useAccount<T>(key: string) {
  return useQuery({
    queryKey: ['account', key],
    queryFn: async () => (await http.get<T>('/account/' + key)).data,
    refetchInterval: key === 'notifications' ? 60000 : false,
  });
}
export function Invite() {
  const invite = useSave(async (value: string) => {
    const addresses = Array.from(
      new Set(value.split(/[,;\s]+/).filter(Boolean)),
    );
    if (!addresses.length || addresses.length > 50)
      throw new Error('Enter 1–50 email addresses');
    const results: string[] = [];
    for (const email of addresses) {
      try {
        const { data } = await http.post('/account/invite', { email });
        results.push(email + ' — ' + data.url);
      } catch (error) {
        results.push(email + ' — ' + getErrorMessage(error));
      }
    }
    return results;
  });
  return (
    <details className="panel">
      <summary className="cursor-pointer font-semibold">
        Invite employees
      </summary>
      <form
        className="stack mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          invite.mutate(String(new FormData(e.currentTarget).get('emails')));
        }}
      >
        <label>
          Work emails
          <textarea
            required
            name="emails"
            placeholder="Paste one address per line or a comma-separated list"
          />
        </label>
        <input
          aria-label="Import single-column CSV"
          type="file"
          accept=".csv"
          onChange={async (e) => {
            const input = e.currentTarget;
            const file = input.files?.[0];
            if (file)
              (
                input.form!.elements.namedItem('emails') as HTMLTextAreaElement
              ).value = (await file.text()).replace(/^email\s*\n/i, '');
          }}
        />
        <p className="hint">
          Invitations expire after 48 hours. Share links privately if SMTP is
          disabled.
        </p>
        <Button type="submit" disabled={invite.isPending}>
          Create invitations
        </Button>
        {invite.data?.map((line) => (
          <p className="break-all text-sm" key={line}>
            {line}
          </p>
        ))}
      </form>
    </details>
  );
}
export function Suspend({ user }: { user: User }) {
  const change = useSave(async () =>
    http.patch('/account/users/' + user.id, { suspended: !user.suspended }),
  );
  return (
    <button
      className="text-primary underline"
      disabled={change.isPending}
      onClick={() => {
        if (confirm('Change account access for ' + user.email + '?'))
          change.mutate(undefined);
      }}
    >
      {user.suspended ? 'Reactivate' : 'Suspend'}
    </button>
  );
}
type Notice = {
  id: string;
  message: string;
  ticketId: string;
  readAt?: string;
  createdAt: string;
};
const subscribe = (listener: () => void) => {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
};
export function HeaderTools() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const org = useAccount<{ company: string; logo?: string }>('setup');
  const inbox = useAccount<Notice[]>('notifications');
  const unread = inbox.data?.filter((n) => !n.readAt).length || 0;
  const { setTheme } = useTheme();
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3 text-sm">
      {!online && (
        <span role="alert" className="text-destructive">
          Offline
        </span>
      )}
      {org.data?.logo && (
        <span
          className="size-7 bg-contain bg-center bg-no-repeat"
          style={{ backgroundImage: 'url(' + org.data.logo + ')' }}
        />
      )}
      <span className="mr-auto truncate font-semibold">
        {org.data?.company}
      </span>
      <Link href="/notifications" className="text-primary">
        Inbox {unread > 0 && <b>({unread})</b>}
      </Link>
      <select
        aria-label="Appearance"
        className="bg-card p-1"
        defaultValue=""
        onChange={(e) => setTheme(e.target.value)}
      >
        <option disabled value="">
          Theme
        </option>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </div>
  );
}
export function Inbox() {
  const inbox = useAccount<Notice[]>('notifications');
  const read = useSave(async () => http.post('/account/read'));
  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          <Button onClick={() => read.mutate(undefined)}>Mark all read</Button>
        }
      />
      <div className="panel divide-y">
        {inbox.error
          ? getErrorMessage(inbox.error)
          : inbox.data?.length
            ? inbox.data.map((n) => (
                <Link
                  key={n.id}
                  className="flex flex-wrap justify-between gap-2 py-4"
                  href={'/tickets/' + n.ticketId}
                >
                  <span
                    className={
                      n.readAt ? 'text-muted-foreground' : 'font-semibold'
                    }
                  >
                    {n.message}
                  </span>
                  <time className="hint">{formatDateTime(n.createdAt)}</time>
                </Link>
              ))
            : 'No notifications yet.'}
      </div>
    </>
  );
}
export function Security() {
  const logout = useLogout();
  const sessions =
    useAccount<
      { id: string; current: boolean; createdAt: string; expires: string }[]
    >('sessions');
  const revoke = useSave(async (id: string) => {
    await http.delete('/account/sessions/' + id);
    if (id === 'all') logout.mutate();
  });
  const change = useSave(async (values: FormData) => {
    await http.post('/account/password', Object.fromEntries(values));
    logout.mutate();
  });
  return (
    <div className="stack max-w-2xl">
      <PageHeader title="Account security" />
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          change.mutate(new FormData(e.currentTarget));
        }}
      >
        <label>
          Current password
          <input name="current" type="password" required />
        </label>
        <label>
          New password
          <input type="password" name="password" minLength={10} required />
        </label>
        <Button type="submit">Change password and sign out</Button>
        <Link href="/enroll" className="text-primary">
          Set up an authenticator
        </Link>
      </form>
      <div className="panel stack">
        <h2 className="font-semibold">Active sessions</h2>
        {sessions.data?.map((s) => (
          <div key={s.id} className="flex items-center justify-between text-sm">
            {formatDateTime(s.createdAt)}
            {s.current ? (
              ' · This device'
            ) : (
              <Button variant="outline" onClick={() => revoke.mutate(s.id)}>
                Revoke
              </Button>
            )}
          </div>
        ))}
        <Button variant="outline" onClick={() => revoke.mutate('all')}>
          Sign out everywhere
        </Button>
      </div>
    </div>
  );
}
function PolicyForm({ policy: p, staff }: { policy: Policy; staff: User[] }) {
  const save = useSave(async (form: FormData) =>
    http.post('/tickets/catalog', {
      ...Object.fromEntries(form),
      kind: p.kind,
      reviewHours: Number(form.get('reviewHours')),
      fulfillHours: Number(form.get('fulfillHours')),
    }),
  );
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(new FormData(e.currentTarget));
      }}
    >
      <h3 className="font-semibold">
        {humanize(p.kind)} · v{p.id}
      </h3>
      {(['reviewer', 'owner', 'escalation'] as const).map((key) => (
        <label key={key}>
          {key === 'owner' ? 'Fulfillment owner' : humanize(key)}
          <select name={key} required defaultValue={p[key]}>
            <option value="">Choose staff</option>
            {staff.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label>
        Priority
        <select name="priority" defaultValue={p.priority}>
          {TICKET_PRIORITIES.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Review hours
        <input
          type="number"
          name="reviewHours"
          min="1"
          max="240"
          required
          defaultValue={p.reviewHours}
        />
      </label>
      <label>
        Fulfillment hours
        <input
          type="number"
          name="fulfillHours"
          min="1"
          max="240"
          required
          defaultValue={p.fulfillHours}
        />
      </label>
      <Button type="submit" disabled={save.isPending}>
        Publish {p.kind} policy
      </Button>
    </form>
  );
}
type Config = {
  cache: boolean;
  name: string;
  timezone: string;
  startHour: number;
  endHour: number;
  weekdays: number[];
  smtp: boolean;
  logo?: string;
  failed: { id: string; createdAt: string }[];
};
export function Settings() {
  const me = useCurrentUser();
  if (me.data?.role !== 'admin') return <p>Administrator access required.</p>;
  return <Admin />;
}
function Admin() {
  const settings = useAccount<Config>('settings');
  const policies = useCatalog();
  const directory = useUsers();
  const [logo, setLogo] = useState<string>();
  const save = useSave(async (form: FormData) =>
    http.patch('/account/settings', {
      ...Object.fromEntries(form),
      startHour: Number(form.get('startHour')),
      endHour: Number(form.get('endHour')),
      weekdays: form.getAll('weekdays').map(Number),
      logo,
    }),
  );
  const email = useSave(async (path: string) => http.post('/account/' + path));
  const org = settings.data;
  if (!org)
    return (
      <p>
        {settings.error ? getErrorMessage(settings.error) : 'Loading settings…'}
      </p>
    );
  return (
    <div className="stack max-w-6xl">
      <PageHeader
        title="Workspace settings"
        description="Invite a second reviewer and set an escalation contact so staff can also submit requests."
      />
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(new FormData(e.currentTarget));
        }}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <label>
            Company name
            <input name="name" required defaultValue={org.name} />
          </label>
          <label>
            Time zone
            <input name="timezone" required defaultValue={org.timezone} />
          </label>
          <label>
            Opening hour
            <input
              name="startHour"
              type="number"
              min="0"
              max="23"
              required
              defaultValue={org.startHour}
            />
          </label>
          <label>
            Closing hour
            <input
              name="endHour"
              type="number"
              min="1"
              max="24"
              required
              defaultValue={org.endHour}
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-4">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => (
            <label key={day}>
              {day}
              <input
                type="checkbox"
                name="weekdays"
                value={i + 1}
                defaultChecked={org.weekdays?.includes(i + 1)}
              />
            </label>
          ))}
        </div>
        <label>
          Logo · PNG or JPEG under 40 KB
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (f.size > 40000) {
                toast.error('Choose a smaller logo');
                return;
              }
              const r = new FileReader();
              r.onload = () => setLogo(String(r.result));
              r.readAsDataURL(f);
            }}
          />
        </label>
        <Button type="submit" className="w-fit">
          Save organization
        </Button>
      </form>
      <h2 className="text-lg font-semibold">Routing and business hours</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        {policies.data?.map((p) => (
          <PolicyForm
            key={p.id}
            policy={p}
            staff={
              directory.data?.filter((u) => isStaff(u.role) && !u.suspended) ??
              []
            }
          />
        ))}
      </div>
      <section className="panel stack">
        <h2 className="font-semibold">System health</h2>
        <p className="hint">
          Database connected ·{' '}
          {org.cache ? 'Redis connected' : 'Redis unavailable'} ·{' '}
          {org.failed.length} failed deliveries
        </p>
        <h2 className="font-semibold">Email delivery</h2>
        {org.smtp ? (
          <Button onClick={() => email.mutate('test-mail')}>
            Send test email
          </Button>
        ) : (
          <p>
            Set SMTP_HOST and mail credentials on the server to enable recovery
            and outbound email.
          </p>
        )}
        {org.failed?.map((f) => (
          <Button key={f.id} onClick={() => email.mutate('retry/' + f.id)}>
            Retry failed delivery from {formatDateTime(f.createdAt)}
          </Button>
        ))}
      </section>
      <Audit />
    </div>
  );
}
function Audit() {
  const [q, search] = useState('');
  const audit =
    useAccount<
      {
        id: string;
        action: string;
        actorId: string;
        createdAt: string;
        ticketId?: string;
      }[]
    >('audit');
  const rows = audit.data?.filter((row) =>
    JSON.stringify(row).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <section className="panel stack">
      <h2 className="font-semibold">Latest 500 audit events</h2>
      <input
        aria-label="Search audit"
        placeholder="Search actions, users and requests"
        onChange={(e) => search(e.target.value)}
      />
      <a
        className="text-primary"
        download="audit.json"
        href={
          'data:application/json;charset=utf-8,' +
          encodeURIComponent(JSON.stringify(rows || []))
        }
      >
        Download matching events
      </a>
      <div className="max-h-80 overflow-auto">
        {rows?.map((row) => (
          <details key={row.id}>
            <summary className="cursor-pointer py-2 text-sm">
              {formatDateTime(row.createdAt)} · {humanize(row.action)}
            </summary>
            <pre className="text-xs whitespace-pre-wrap">
              {JSON.stringify(row, null, 2)}
            </pre>
          </details>
        ))}
      </div>
    </section>
  );
}
