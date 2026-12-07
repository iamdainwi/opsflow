import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Specs share one MySQL and one Redis (including rate-limit counters keyed by IP).
    fileParallelism: false,
    setupFiles: ['reflect-metadata'],
  },
});
