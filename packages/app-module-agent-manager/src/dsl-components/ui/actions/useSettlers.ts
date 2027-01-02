import { useCallback, useRef } from 'react';
import type { ActionResult } from './actionResult.js';

/**
 * The callers of a "reload" that wait for the next answer of a loader: `wait()` returns a promise, `settle(result)` resolves every one waiting. A request replaced by
 * a newer one leaves its waiters for the newer one. This is what lets a Retry button say what its own request answered.
 */
export function useSettlers(): { wait: () => Promise<ActionResult>; settle: (result: ActionResult) => void } {
  const waiters = useRef<Array<(result: ActionResult) => void>>([]);
  const wait = useCallback(
    () =>
      new Promise<ActionResult>((resolve) => {
        waiters.current.push(resolve);
      }),
    [],
  );
  const settle = useCallback((result: ActionResult) => {
    const waiting = waiters.current;
    waiters.current = [];
    for (const resolve of waiting) {
      resolve(result);
    }
  }, []);
  return { wait, settle };
}
