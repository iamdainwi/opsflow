import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketCategory,
  type TicketPriority,
  type TicketStatus,
} from '@/api';
import { humanize } from '@/lib/format';

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline';

export const STATUS_VARIANT: Record<TicketStatus, BadgeVariant> = {
  OPEN: 'secondary',
  IN_REVIEW: 'outline',
  APPROVED: 'default',
  REJECTED: 'destructive',
  CLOSED: 'outline',
  IN_FULFILLMENT: 'secondary',
  FULFILLED: 'default',
  CHANGES_REQUESTED: 'outline',
  CANCELLED: 'outline',
};

export const PRIORITY_VARIANT: Record<TicketPriority, BadgeVariant> = {
  LOW: 'outline',
  MEDIUM: 'secondary',
  HIGH: 'default',
  CRITICAL: 'destructive',
};

const toOptions = <T extends string>(values: readonly T[]) =>
  values.map((value) => ({ value, label: humanize(value) }));

export const STATUS_OPTIONS = toOptions(TICKET_STATUSES);
export const PRIORITY_OPTIONS = toOptions(TICKET_PRIORITIES);
export const CATEGORY_LABEL = (category: TicketCategory) =>
  category === 'IT_ACCESS' ? 'IT access' : humanize(category);

export const CATEGORY_OPTIONS = TICKET_CATEGORIES.map((value) => ({
  value,
  label: CATEGORY_LABEL(value),
}));
