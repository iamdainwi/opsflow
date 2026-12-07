import axios from 'axios';
import { toApiError } from './errors';

// All requests go to the Next.js route handlers under /api, which attach the
// session token server-side; the browser never handles the JWT.
export const http = axios.create({
  baseURL: '/api',
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

const PUBLIC_PATHS = ['/login', '/register'];

http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = toApiError(error);
    const onPublicPage =
      typeof window !== 'undefined' &&
      PUBLIC_PATHS.includes(window.location.pathname);

    // An expired or revoked session: send the user back to sign in.
    if (
      apiError.status === 401 &&
      typeof window !== 'undefined' &&
      !onPublicPage
    ) {
      const next = encodeURIComponent(
        window.location.pathname + window.location.search,
      );
      // Full navigation on purpose: it also discards all cached client state.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/login?next=${next}`);
    }
    return Promise.reject(apiError);
  },
);
