import axios from 'axios';
import { toApiError } from './errors';
import { isOnPublicPage, redirectToLogin } from './redirect';

// All requests go to the Next.js route handlers under /api, which attach the
// session token server-side; the browser never handles the JWT.
export const http = axios.create({
  baseURL: '/api',
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = toApiError(error);
    // An expired or revoked session: send the user back to sign in.
    if (
      apiError.status === 401 &&
      typeof window !== 'undefined' &&
      !isOnPublicPage()
    ) {
      redirectToLogin();
    }
    return Promise.reject(apiError);
  },
);
