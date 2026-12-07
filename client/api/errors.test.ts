import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';
import { ApiError, getErrorMessage, toApiError } from './errors';

const axiosError = (status?: number, data?: unknown) =>
  new AxiosError(
    'failed',
    'ERR',
    undefined,
    undefined,
    status === undefined
      ? undefined
      : ({ status, data, statusText: '', headers: {}, config: {} } as never),
  );

describe('toApiError', () => {
  it('keeps the first validation message and all of them', () => {
    const error = toApiError(
      axiosError(400, { message: ['name is required', 'email is invalid'] }),
    );
    expect(error.status).toBe(400);
    expect(error.message).toBe('name is required');
    expect(error.messages).toEqual(['name is required', 'email is invalid']);
  });

  it('uses a single string message', () => {
    expect(
      toApiError(axiosError(409, { message: 'Email already registered' }))
        .message,
    ).toBe('Email already registered');
  });

  it('explains rate limiting', () => {
    const error = toApiError(
      axiosError(429, { message: 'ThrottlerException' }),
    );
    expect(error.status).toBe(429);
    expect(error.message).toMatch(/too many requests/i);
  });

  it('reports an unreachable server when there is no response', () => {
    const error = toApiError(axiosError());
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/cannot reach the server/i);
  });

  it('falls back to a generic message for empty bodies', () => {
    expect(toApiError(axiosError(500, {})).message).toMatch(
      /something went wrong/i,
    );
  });

  it('passes ApiError through and wraps unknown errors', () => {
    const original = new ApiError('x', 418);
    expect(toApiError(original)).toBe(original);
    expect(getErrorMessage(new Error('boom'))).toBe('boom');
    expect(getErrorMessage('weird')).toBe('Something went wrong.');
  });
});
