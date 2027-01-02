import { useSyncExternalStore } from 'react';

/**
 * The page has lost its link with the module (the module restarted and a new token did not help): one flag for the whole page, shown by
 * `ui/banner/StaleModuleNotice.tsx` with a Reload button. A store of its own because the writes (`runAction`) are far from where the notice sits.
 */
let stale = false;
const listeners = new Set<() => void>();

export function markModuleStale(): void {
  if (!stale) {
    stale = true;
    listeners.forEach((listener) => listener());
  }
}

/** Tests only: the flag is module-wide. */
export function resetModuleStale(): void {
  stale = false;
  listeners.forEach((listener) => listener());
}

export function useModuleStale(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => stale,
    () => stale,
  );
}
