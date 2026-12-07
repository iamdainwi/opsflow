import { z } from 'zod';
import { TICKET_CATEGORIES, TICKET_PRIORITIES } from '@/api';

export const ticketSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Enter a title')
    .max(256, 'At most 256 characters'),
  description: z
    .string()
    .trim()
    .min(1, 'Describe what you need')
    .max(10_000, 'At most 10,000 characters'),
  category: z.enum(TICKET_CATEGORIES, { error: 'Choose a category' }),
  priority: z.enum(TICKET_PRIORITIES),
});

export type TicketValues = z.infer<typeof ticketSchema>;
