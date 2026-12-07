import { describe, expect, it } from 'vitest';
import { ticketSchema } from './schemas';

const valid = {
  title: 'VPN',
  description: 'Need access',
  category: 'IT_ACCESS',
  priority: 'MEDIUM',
};

describe('ticketSchema', () => {
  it('accepts a complete ticket', () => {
    expect(ticketSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    [{ ...valid, title: '   ' }, 'Enter a title'],
    [{ ...valid, description: '' }, 'Describe what you need'],
    [{ ...valid, category: undefined }, 'Choose a category'],
    [{ ...valid, title: 'x'.repeat(257) }, 'At most 256 characters'],
  ])('rejects invalid input', (input, message) => {
    const result = ticketSchema.safeParse(input);
    expect(result.error?.issues.map((i) => i.message)).toContain(message);
  });

  it('rejects unknown categories', () => {
    expect(ticketSchema.safeParse({ ...valid, category: 'HR' }).success).toBe(
      false,
    );
  });
});
