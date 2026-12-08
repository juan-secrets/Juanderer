import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Each workspace is its own project: the frontend reuses its vite.config.ts
    projects: ['frontend', 'backend'],
    // Downloads the SRD source files once if they are missing (tests read them)
    globalSetup: ['backend/src/services/srd/test-setup.ts'],
    // No tests yet: remove once the first ones are written
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['frontend/src/**/*.{ts,tsx}', 'backend/src/**/*.ts'],
      reporter: ['text', 'html', 'lcov'],
    },
  },
});
