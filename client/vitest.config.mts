import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const root = import.meta.dirname;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': root,
      // The real package throws outside React Server Components.
      'server-only': path.join(root, 'tests/stubs/server-only.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['**/*.test.{ts,tsx}'],
    exclude: ['node_modules', '.next'],
    coverage: {
      provider: 'v8',
      include: [
        'api/**',
        'features/**',
        'lib/**',
        'proxy.ts',
        'app/api/**',
        'components/layout/**',
        'components/shared/**',
      ],
      exclude: ['**/*.test.{ts,tsx}', '**/index.ts', '**/*.types.ts'],
    },
  },
});
