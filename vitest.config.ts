import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Each workspace is its own project: the frontend reuses its vite.config.ts
    projects: ['frontend', 'backend', 'shared'],
    // No tests yet: remove once the first ones are written
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['frontend/src/**/*.{ts,tsx}', 'backend/src/**/*.ts', 'shared/src/**/*.ts'],
      reporter: ['text', 'html', 'lcov'],
    },
  },
});
