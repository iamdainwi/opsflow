import type { TicketPriority, TicketStatus } from '@/api';
import { Badge } from '@/components/ui/badge';
import { humanize } from '@/lib/format';
import { PRIORITY_VARIANT, STATUS_VARIANT } from '../constants';

export const StatusBadge = ({ status }: { status: TicketStatus }) => (
  <Badge variant={STATUS_VARIANT[status]}>{humanize(status)}</Badge>
);

export const PriorityBadge = ({ priority }: { priority: TicketPriority }) => (
  <Badge variant={PRIORITY_VARIANT[priority]}>{humanize(priority)}</Badge>
);
