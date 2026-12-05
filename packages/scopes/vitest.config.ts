import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: { name: 'scopes', include: ['test/**/*.test.ts'], globals: true },
  resolve: {
    alias: {
      '@sprout/scopes': path.resolve(__dirname, './src'),
    },
  },
});
