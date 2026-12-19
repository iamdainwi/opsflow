'use client';

import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OptionSelect } from '@/components/shared/option-select';
import {
  CATEGORY_OPTIONS,
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
} from '../constants';
import type { ListFilters } from './use-list-params';

const ALL = 'all';
const withAll = (
  label: string,
  options: readonly { value: string; label: string }[],
) => [{ value: ALL, label: `All ${label}` }, ...options];

interface TicketFiltersProps {
  filters: ListFilters;
  onChange: (patch: Record<string, string | undefined>) => void;
  showMine: boolean;
}

export function TicketFilters({
  filters,
  onChange,
  showMine,
}: TicketFiltersProps) {
  const hasFilters = !!(
    filters.q ||
    filters.sort ||
    filters.queue ||
    filters.status ||
    filters.priority ||
    filters.category ||
    filters.mine
  );
  const set = (key: string) => (value: string) =>
    onChange({ [key]: value === ALL ? undefined : value });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <OptionSelect
        value={filters.status ?? ALL}
        onChange={set('status')}
        options={withAll('statuses', STATUS_OPTIONS)}
        className="w-40"
      />
      <OptionSelect
        value={filters.priority ?? ALL}
        onChange={set('priority')}
        options={withAll('priorities', PRIORITY_OPTIONS)}
        className="w-40"
      />
      <OptionSelect
        value={filters.category ?? ALL}
        onChange={set('category')}
        options={withAll('categories', CATEGORY_OPTIONS)}
        className="w-44"
      />
      {showMine && (
        <Button
          variant={filters.mine ? 'default' : 'outline'}
          aria-pressed={filters.mine}
          onClick={() => onChange({ mine: filters.mine ? undefined : '1' })}
        >
          Assigned to me
        </Button>
      )}
      {hasFilters && (
        <Button
          variant="ghost"
          onClick={() =>
            onChange({
              q: undefined,
              queue: undefined,
              sort: undefined,
              status: undefined,
              priority: undefined,
              category: undefined,
              mine: undefined,
            })
          }
        >
          <XIcon /> Clear
        </Button>
      )}
    </div>
  );
}
