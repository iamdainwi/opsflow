import { describe, expect, it } from 'vitest';
import { formatDuration, humanize, safeRedirectPath } from './format';

describe('humanize', () => {
  it('turns enum values into sentence case', () => {
    expect(humanize('IN_REVIEW')).toBe('In review');
    expect(humanize('CRITICAL')).toBe('Critical');
  });
});

describe('formatDuration', () => {
  it.each([
    [42, '42s'],
    [60, '1m'],
    [3_660, '1h 1m'],
    [90_000, '1d 1h'],
    [172_800, '2d'],
  ])('%i seconds -> %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe('safeRedirectPath', () => {
  it('allows same-site paths', () => {
    expect(safeRedirectPath('/tickets/abc?x=1')).toBe('/tickets/abc?x=1');
  });

  it.each([
    null,
    '',
    'https://evil.test',
    '//evil.test',
    'javascript:alert(1)',
  ])('falls back for %s', (value) => {
    expect(safeRedirectPath(value)).toBe('/tickets');
  });
});
