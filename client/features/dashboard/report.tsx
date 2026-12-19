'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { http, getErrorMessage } from '@/api';
import { formatDuration, humanize } from '@/lib/format';
import { useUserDirectory } from '../users/hooks';
type Row = {
  number: number;
  category: string;
  status: string;
  createdAt: string;
  decidedAt: string | null;
  fulfilledAt: string | null;
  assigneeId: string | null;
  dueAt: string | null;
  pausedAt: string | null;
  reviewLate: boolean | null;
  fulfillLate: boolean | null;
};
function timing(values: number[]) {
  if (!values.length) return '—';
  values.sort((a, b) => a - b);
  const index = (values.length - 1) / 2;
  const median = (values[Math.floor(index)] + values[Math.ceil(index)]) / 2;
  return (
    formatDuration(Math.round(median / 1000)) +
    ' / ' +
    formatDuration(
      Math.round(values.reduce((a, b) => a + b, 0) / values.length / 1000),
    )
  );
}
export function Report() {
  const { nameOf } = useUserDirectory();
  const [from, start] = useState('');
  const [to, end] = useState('');
  const report = useQuery({
    queryKey: ['report', from, to],
    queryFn: async () => ({
      rows: (await http.get<Row[]>('/tickets/report', { params: { from, to } }))
        .data,
      now: Date.now(),
    }),
    refetchInterval: 60000,
  });
  if (report.error) return <p role="alert">{getErrorMessage(report.error)}</p>;
  const rows = report.data?.rows ?? [];
  const now = report.data?.now ?? 0;
  const active = rows.filter((t) => t.dueAt && !t.pausedAt);
  const checks = rows
    .flatMap((t) => [t.reviewLate, t.fulfillLate])
    .filter((v) => v !== null);
  const byMonth: Record<string, number> = {};
  const workload: Record<string, number> = {};
  for (const row of rows) {
    const key = row.createdAt.slice(0, 7) + ' · ' + humanize(row.category);
    byMonth[key] = (byMonth[key] || 0) + 1;
  }
  for (const row of active) {
    const key = row.assigneeId || 'Unassigned';
    workload[key] = (workload[key] || 0) + 1;
  }
  function download() {
    if (!rows.length) return;
    const csv = [
      Object.keys(rows[0]).join(','),
      ...rows.map((r) =>
        Object.values(r)
          .map((v) => '"' + String(v ?? '').replaceAll('"', '""') + '"')
          .join(','),
      ),
    ].join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = 'requests.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <section className="panel stack">
      <h2 className="text-lg font-semibold">Delivery performance</h2>
      <div className="flex flex-wrap items-end gap-4">
        <label>
          Created from (UTC)
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          Through (UTC)
          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => end(e.target.value)}
          />
        </label>
        <button className="cta" disabled={!rows.length} onClick={download}>
          Export CSV
        </button>
      </div>
      <p className="hint">
        {report.isPending ? 'Loading…' : rows.length + ' requests'} · Up to
        10,000 most recent matches. Queue links open all dates.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(
          [
            [
              'Pending review',
              '/tickets?queue=pending',
              rows.filter(
                (t) => t.status === 'OPEN' || t.status === 'IN_REVIEW',
              ).length,
            ],
            [
              'Unassigned',
              '/tickets?queue=unassigned',
              rows.filter(
                (t) =>
                  !t.assigneeId && ['OPEN', 'IN_REVIEW'].includes(t.status),
              ).length,
            ],
            [
              'Overdue',
              '/tickets?queue=overdue',
              active.filter((t) => Date.parse(t.dueAt!) < now).length,
            ],
            [
              'Due in 24 hours',
              '/tickets?queue=due',
              active.filter(
                (t) =>
                  Date.parse(t.dueAt!) >= now &&
                  Date.parse(t.dueAt!) <= now + 86400000,
              ).length,
            ],
          ] as const
        ).map(([name, url, n]) => (
          <Link
            className="rounded-xl bg-muted p-4 text-sm"
            href={url}
            key={name}
          >
            {name}
            <strong className="mt-1 block text-2xl">{n}</strong>
          </Link>
        ))}
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <div>
          <p className="hint">Stages on time</p>
          {checks.length
            ? Math.round(
                (checks.filter((v) => !v).length * 100) / checks.length,
              ) + '%'
            : '—'}
        </div>
        <div>
          <p className="hint">Review · median / mean</p>
          {timing(
            rows.flatMap((r) =>
              r.decidedAt
                ? [Date.parse(r.decidedAt) - Date.parse(r.createdAt)]
                : [],
            ),
          )}
        </div>
        <div>
          <p className="hint">Fulfillment · median / mean</p>
          {timing(
            rows.flatMap((r) =>
              r.fulfilledAt && r.decidedAt
                ? [Date.parse(r.fulfilledAt) - Date.parse(r.decidedAt)]
                : [],
            ),
          )}
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {[byMonth, workload].map((group, i) => (
          <div key={i}>
            <h3 className="mb-2 font-semibold">
              {i ? 'Active workload' : 'Monthly volume'}
            </h3>
            {Object.entries(group).map(([key, n]) => (
              <div
                key={key}
                className="flex justify-between border-t py-2 text-sm"
              >
                {i ? (nameOf(key) ?? key) : key}
                <strong>{n}</strong>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
