// Full navigation on purpose: it also discards all cached client state.
export function redirectToLogin() {
  const next = encodeURIComponent(
    window.location.pathname + window.location.search,
  );
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/login?next=${next}`);
}

export const isOnPublicPage = () =>
  [
    '/login',
    '/register',
    '/setup',
    '/forgot',
    '/reset',
    '/invite',
    '/enroll',
  ].includes(window.location.pathname);
