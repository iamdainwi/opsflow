import { isAxiosError } from 'axios';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly messages: string[] = [message],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ErrorBody {
  message?: string | string[];
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (isAxiosError<ErrorBody>(error)) {
    const status = error.response?.status ?? 0;
    const raw = error.response?.data?.message;
    const messages = Array.isArray(raw) ? raw : raw ? [raw] : [];

    if (status === 0) {
      return new ApiError('Cannot reach the server. Check your connection.', 0);
    }
    if (status === 429) {
      return new ApiError(
        'Too many requests. Please wait a moment and retry.',
        429,
      );
    }
    const first = messages[0] ?? 'Something went wrong. Please try again.';
    return new ApiError(first, status, messages.length ? messages : [first]);
  }

  return new ApiError(
    error instanceof Error ? error.message : 'Something went wrong.',
    0,
  );
}

export const getErrorMessage = (error: unknown) => toApiError(error).message;
