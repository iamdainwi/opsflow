import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './schemas';

describe('registerSchema', () => {
  const valid = {
    name: ' Ada ',
    email: 'ada@x.test',
    password: 'supersecret1',
  };

  it('trims the name', () => {
    expect(registerSchema.parse(valid).name).toBe('Ada');
  });

  it.each([
    [{ ...valid, name: '  ' }, 'Enter your name'],
    [{ ...valid, email: 'nope' }, 'Enter a valid email address'],
    [{ ...valid, password: 'short' }, 'Use at least 8 characters'],
    [{ ...valid, password: 'x'.repeat(73) }, 'Use at most 72 characters'],
  ])('rejects invalid input', (input, message) => {
    const result = registerSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.message)).toContain(message);
  });
});

describe('loginSchema', () => {
  it('requires a password but not a minimum length', () => {
    expect(
      loginSchema.safeParse({ email: 'a@x.test', password: 'x' }).success,
    ).toBe(true);
    expect(
      loginSchema.safeParse({ email: 'a@x.test', password: '' }).success,
    ).toBe(false);
  });
});
