import type { TicketPriority, TicketStatus } from '@/api';
import { Badge } from '@/components/ui/badge';
import { humanize } from '@/lib/format';
import { PRIORITY_VARIANT, STATUS_VARIANT } from '../constants';

export const StatusBadge = ({ status }: { status: TicketStatus }) => (
  <Badge
    className={
      status === 'FULFILLED' || status === 'APPROVED'
        ? 'bg-emerald-100 text-emerald-900'
        : status === 'CHANGES_REQUESTED'
          ? 'bg-amber-100 text-amber-950'
          : status === 'IN_REVIEW' || status === 'IN_FULFILLMENT'
            ? 'bg-sky-100 text-sky-950'
            : ''
    }
    variant={STATUS_VARIANT[status]}
  >
    {humanize(status)}
  </Badge>
);

export const PriorityBadge = ({ priority }: { priority: TicketPriority }) => (
  <Badge variant={PRIORITY_VARIANT[priority]}>{humanize(priority)}</Badge>
);
