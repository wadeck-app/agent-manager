import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { clearRulesCache } from './batch/useBatchReads.js';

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
