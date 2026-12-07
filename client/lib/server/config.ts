import 'server-only';

export const API_URL = (process.env.API_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);

export const SESSION_COOKIE = 'opsflow_session';
