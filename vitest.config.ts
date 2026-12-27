import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Each workspace is its own project: the frontend reuses its vite.config.ts
    projects: ['frontend', 'backend', 'shared', 'rules', 'mobile'],
    // Downloads the SRD source files once if they are missing (tests read them)
    globalSetup: ['backend/src/services/srd/test-setup.ts'],
    // No tests yet: remove once the first ones are written
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      // Code only: backend/src also holds data files (JSON, SQL)
      include: [
        'frontend/src/**/*.{ts,tsx}',
        'backend/src/**/*.ts',
        'shared/src/**/*.ts',
        'rules/src/**/*.ts',
        'mobile/src/**/*.{ts,tsx}',
      ],
      reporter: ['text', 'html', 'lcov'],
    },
  },
});
