'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  KeyRoundIcon,
  MonitorIcon,
  BlocksIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { http, getErrorMessage, type Policy } from '@/api';
import { useCreateTicket } from '../hooks';
import { TicketForm } from './ticket-form';
export function useCatalog() {
  return useQuery({
    queryKey: ['catalog'],
    queryFn: async () => (await http.get<Policy[]>('/tickets/catalog')).data,
  });
}
const services = {
  access: {
    icon: KeyRoundIcon,
    title: 'Access',
    summary: 'Get permissions for a system, repository, VPN or application.',
    category: 'IT_ACCESS',
    fields: ['System', 'Permission', 'Required date', 'Expiration'],
  },
  equipment: {
    icon: MonitorIcon,
    title: 'Equipment',
    summary: 'Order a laptop, replace a device or request accessories.',
    category: 'INFRASTRUCTURE',
    fields: [
      'Equipment',
      'Quantity',
      'Location',
      'Required date',
      'Replacement reason',
    ],
  },
  software: {
    icon: BlocksIcon,
    title: 'Software',
    summary: 'Request a new license, subscription or renewal.',
    category: 'PROCUREMENT',
    fields: ['Product', 'Vendor', 'Licenses', 'Cost', 'Currency'],
  },
} as const;
export function Answers({
  kind,
  answers,
}: {
  kind: Policy['kind'];
  answers?: Record<string, string>;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {services[kind].fields.map((field) => {
        const optional = ['Expiration', 'Replacement reason'].includes(field);
        const type = ['Expiration', 'Required date'].includes(field)
          ? 'date'
          : ['Quantity', 'Licenses', 'Cost'].includes(field)
            ? 'number'
            : 'text';
        return (
          <label key={field}>
            {field}
            {optional ? ' (optional)' : ''}
            <input
              name={field}
              type={type}
              required={!optional}
              maxLength={300}
              min={field === 'Cost' ? 0 : 1}
              step={field === 'Cost' ? '0.01' : 1}
              placeholder={field === 'Currency' ? 'USD' : undefined}
              pattern={field === 'Currency' ? '[A-Z]{3}' : undefined}
              defaultValue={answers?.[field]}
            />
          </label>
        );
      })}
    </div>
  );
}
export function Catalog() {
  const catalog = useCatalog();
  const [policy, select] = useState<Policy>();
  const [search, setSearch] = useState('');
  const create = useCreateTicket();
  if (catalog.error)
    return <Button onClick={() => catalog.refetch()}>Reload services</Button>;
  if (!catalog.data) return <p>Loading services…</p>;
  if (!catalog.data.length) return <TicketForm />;
  if (!policy) {
    const choices = catalog.data.filter((p) =>
      (services[p.kind].title + ' ' + services[p.kind].summary)
        .toLowerCase()
        .includes(search.toLowerCase()),
    );
    return (
      <div className="stack max-w-5xl">
        <PageHeader
          title="Service catalog"
          description="Choose what you need. We’ll send your request to the right reviewer."
        />
        <input
          aria-label="Search services"
          placeholder="Search services…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="grid gap-4 md:grid-cols-3">
          {choices.map((p) => {
            const item = services[p.kind];
            return (
              <button
                key={p.id}
                className="panel group flex flex-col items-start gap-4 text-left transition hover:border-primary hover:shadow-md"
                onClick={() => select(p)}
              >
                <span className="rounded-xl bg-primary/10 p-3 text-primary">
                  <item.icon />
                </span>
                <span className="text-lg font-semibold">{item.title}</span>
                <span className="hint grow">{item.summary}</span>
                <span className="flex items-center gap-2 text-sm font-medium text-primary">
                  Request {p.kind} <ArrowRightIcon size={16} />
                </span>
              </button>
            );
          })}
        </div>
        {!choices.length && (
          <p>No services found. Try access, equipment or software.</p>
        )}
      </div>
    );
  }
  return (
    <div className="stack max-w-2xl">
      <Button
        variant="ghost"
        className="w-fit"
        onClick={() => select(undefined)}
      >
        <ArrowLeftIcon /> Catalog
      </Button>
      <PageHeader
        title={'Request ' + policy.kind}
        description={
          'Review target of ' +
          policy.reviewHours +
          ' business hours. Priority is set by IT.'
        }
      />
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const { title, description, ...answers } = Object.fromEntries(
            new FormData(e.currentTarget),
          ) as Record<string, string>;
          create.mutate({
            title,
            description,
            answers,
            policyId: policy.id,
            category: services[policy.kind].category,
          });
        }}
      >
        <label>
          Summary
          <input required name="title" maxLength={256} />
        </label>
        <Answers kind={policy.kind} />
        <label>
          Business justification
          <textarea name="description" required rows={4} maxLength={10000} />
        </label>
        <p className="hint">
          Leave out passwords and secrets. You can add files after submission.
        </p>
        {create.error && (
          <p role="alert" className="text-destructive">
            {getErrorMessage(create.error)}
          </p>
        )}
        <Button type="submit" disabled={create.isPending}>
          Submit request
        </Button>
      </form>
    </div>
  );
}
