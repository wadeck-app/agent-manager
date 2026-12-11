import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Capped: the machine is a working desktop and 20 workers of ~94 MB slowed it (claude-owner, 2026-12-11); the timeouts below make a slower run harmless.
    maxWorkers: 4,
    globals: true,
    environment: 'node',
    include: ['test-support/**/*.test.ts'],
    // The guard and the isolation protect the real configuration folder for the tests of this repository, including these.
    globalSetup: ['./test-support/guardRealConfig.ts'],
    setupFiles: ['./test-support/isolateEnv.ts'],
    testTimeout: 300_000,
    hookTimeout: 300_000,
  },
});
