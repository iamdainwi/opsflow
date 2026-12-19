import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './browser',
  workers: 1,
  timeout: 100000,
  expect: { timeout: 15000 },
  use: { baseURL: process.env.PUBLIC_URL || 'http://127.0.0.1:33111' },
});
