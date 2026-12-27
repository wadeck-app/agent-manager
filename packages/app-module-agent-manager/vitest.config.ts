import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const coreSrc = fileURLToPath(new URL('../agent-manager-core/src/', import.meta.url));
const moduleSrc = fileURLToPath(new URL('./src/', import.meta.url));

// The tests read the core package from its SOURCES, so `npm test` inside this package works on a fresh checkout, without a prior build of core
// (its package exports point to dist/). Exact subpaths only: they mirror the "exports" of the core package.json.
const alias = [
  // The `@/` imports of the module (tsconfig paths "@/*" -> "./src/*"): the layers import each other through it, never through `../../`.
  { find: /^@\//, replacement: moduleSrc },
  { find: /^@wadeck-app\/agent-manager-core$/, replacement: `${coreSrc}index.ts` },
  { find: /^@wadeck-app\/agent-manager-core\/folders$/, replacement: `${coreSrc}folders/index.ts` },
  { find: /^@wadeck-app\/agent-manager-core\/launch$/, replacement: `${coreSrc}launch/index.ts` },
  { find: /^@wadeck-app\/agent-manager-core\/reply$/, replacement: `${coreSrc}reply/index.ts` },
  { find: /^@wadeck-app\/agent-manager-core\/transcript$/, replacement: `${coreSrc}transcript/index.ts` },
];

// Timeouts are guards against a test that HANGS, never a performance limit: no test may fail because the machine is slow
// (a Windows CI runner is several times slower than a laptop for file and process work).
const timeouts = { testTimeout: 300_000, hookTimeout: 300_000 };

/*
 * Two suites with different needs:
 *  - backend: the routes and the packaging checks, plain Node. The shared isolation (test-support/) redirects the real configuration folder of the developer
 *    to a temp folder before any test code runs, and a run that changes the real folder FAILS.
 *  - ui: the React components and their pure logic (src/dsl-components), jsdom. Same isolation, so no test can touch the real folders either.
 */
export default defineConfig({
  test: {
    // Capped: the machine is a working desktop and 20 workers of ~94 MB slowed it (claude-owner, 2026-12-11); the timeouts below make a slower run harmless.
    maxWorkers: 4,
    projects: [
      {
        // LAYOUT-6: core's `#` subpath imports resolve to its sources under the `source` condition (both settings are needed, else they resolve to dist).
        resolve: { alias, conditions: ['source'] },
        ssr: { resolve: { conditions: ['source'] } },
        test: {
          name: 'backend',
          // Same cap as the root: a project must never fall back to one worker per core.
          maxWorkers: 4,
          root: import.meta.dirname,
          globals: true,
          environment: 'node',
          restoreMocks: true,
          globalSetup: ['../../test-support/guardRealConfig.ts'],
          // vitest.setup.ts: this module's own sandbox on top of the shared one (a registry folder for app-core-cli dev).
          setupFiles: ['../../test-support/isolateEnv.ts', './src/backend/vitest.setup.ts'],
          include: ['src/backend/**/*.test.ts', 'src/commons/**/*.test.ts', 'src/dsl-scenarios/**/*.test.ts'],
          exclude: ['src/dsl-scenarios/**/*.page.test.ts'],
          ...timeouts,
        },
      },
      {
        plugins: [react()],
        // LAYOUT-6: core's `#` subpath imports resolve to its sources under the `source` condition (both settings are needed, else they resolve to dist).
        resolve: { alias, conditions: ['source'] },
        ssr: { resolve: { conditions: ['source'] } },
        test: {
          name: 'ui',
          // Same cap as the root: a project must never fall back to one worker per core.
          maxWorkers: 4,
          root: import.meta.dirname,
          globals: true,
          environment: 'jsdom',
          restoreMocks: true,
          globalSetup: ['../../test-support/guardRealConfig.ts'],
          setupFiles: ['../../test-support/isolateEnv.ts', './src/dsl-components/test-setup.ts'],
          include: ['src/dsl-components/**/*.test.{ts,tsx}', 'src/dsl-forks/**/*.test.{ts,tsx}', 'src/dsl-scenarios/**/*.page.test.ts'],
          ...timeouts,
        },
      },
    ],
  },
});
