'use client';

import { RefreshCwIcon } from 'lucide-react';
import { TICKET_PRIORITIES, TICKET_STATUSES } from '@/api';
import { PageHeader } from '@/components/layout/page-header';
import { QueryError } from '@/components/shared/query-error';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { PRIORITY_VARIANT, STATUS_VARIANT } from '@/features/tickets/constants';
import { useTicketStats } from '@/features/tickets/hooks';
import { formatDateTime, formatDuration, humanize } from '@/lib/format';
import { Badge } from '@/components/ui/badge';

function Breakdown({
  title,
  rows,
  total,
}: {
  title: string;
  total: number;
  rows: {
    key: string;
    count: number;
    variant: 'default' | 'secondary' | 'destructive' | 'outline';
  }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.map((row) => (
          <div key={row.key} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <Badge variant={row.variant}>{humanize(row.key)}</Badge>
              <span className="tabular-nums">{row.count}</span>
            </div>
            <Progress value={total ? (row.count / total) * 100 : 0} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function StatsView() {
  const stats = useTicketStats();

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          stats.data
            ? `Updated ${formatDateTime(stats.data.generatedAt)}`
            : 'Ticket metrics'
        }
        actions={
          <Button
            variant="outline"
            onClick={() => stats.refetch()}
            disabled={stats.isFetching}
          >
            <RefreshCwIcon
              className={stats.isFetching ? 'animate-spin' : undefined}
            />{' '}
            Refresh
          </Button>
        }
      />
      {stats.isError ? (
        <QueryError error={stats.error} retry={() => stats.refetch()} />
      ) : !stats.data ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardDescription>Total tickets</CardDescription>
                <CardTitle className="text-3xl tabular-nums">
                  {stats.data.total}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Average time to decision</CardDescription>
                <CardTitle className="text-3xl tabular-nums">
                  {stats.data.avgResolutionSeconds === null
                    ? '—'
                    : formatDuration(stats.data.avgResolutionSeconds)}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Breakdown
              title="By status"
              total={stats.data.total}
              rows={TICKET_STATUSES.map((key) => ({
                key,
                count: stats.data.byStatus[key],
                variant: STATUS_VARIANT[key],
              }))}
            />
            <Breakdown
              title="By priority"
              total={stats.data.total}
              rows={TICKET_PRIORITIES.map((key) => ({
                key,
                count: stats.data.byPriority[key],
                variant: PRIORITY_VARIANT[key],
              }))}
            />
          </div>
        </>
      )}
    </>
  );
}
