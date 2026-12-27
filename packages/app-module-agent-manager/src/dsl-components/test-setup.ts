import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { clearRulesCache } from './batch/bypass/useBatchReads.js';

// The default 1 s of findBy / waitFor is a performance limit, and the vitest config says no test may fail because the machine is slow: under a full run (4 workers,
// other tools running) the page tests compaction, threadLink and ListFooter timed out at 1 s and passed alone (seen 2026-12-24). A test that hangs is still stopped by testTimeout.
configure({ asyncUtilTimeout: 30_000 });

// jsdom has no ResizeObserver, which the card of the dsl-ui Tooltip (Radix popper) measures with: a silent stand-in (a test that needs to drive it stubs its own, vi.stubGlobal).
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

beforeEach(() => {
  // The rules read per folder are kept for a few minutes across dialog opens: every test starts with none.
  clearRulesCache();
  // A dismissed notice is remembered for the browser session: every test starts with none dismissed.
  if (typeof window !== 'undefined') {
    window.sessionStorage.clear();
  }
});
afterEach(() => {
  cleanup();
});
