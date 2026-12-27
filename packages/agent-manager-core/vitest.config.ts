import { defineConfig } from 'vitest/config';

export default defineConfig({
  // LAYOUT-6: the `#` subpath imports of package.json resolve to the sources under the `source` condition (both settings are needed, else they resolve to dist).
  resolve: { conditions: ['source'] },
  ssr: { resolve: { conditions: ['source'] } },
  test: {
    // Capped: the machine is a working desktop and 20 workers of ~94 MB slowed it (claude-owner, 2026-12-11); the timeouts below make a slower run harmless.
    maxWorkers: 4,
    globals: true,
    environment: 'node',
    restoreMocks: true,
    // Mandatory, shared by every package (see test-support/): the real configuration folder of the developer is redirected to a temp folder before
    // any test code runs, and a run that changes the real folder FAILS.
    globalSetup: ['../../test-support/guardRealConfig.ts'],
    setupFiles: ['../../test-support/isolateEnv.ts'],
    include: ['src/**/*.test.ts'],
    // Timeouts are guards against a test that HANGS, never a performance limit: no test may fail because the machine is slow.
    testTimeout: 300_000,
    hookTimeout: 300_000,
  },
});
