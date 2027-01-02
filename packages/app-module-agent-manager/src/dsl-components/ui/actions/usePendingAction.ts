import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '#dsl-components/logic/errorText.js';
import { checkedLine, type ActionOutcome, type ActionResult } from './actionResult.js';

/** How long the line of a success stays; a failure stays until the next try (it is still true). */
export const RESULT_MS = 6000;

export interface PendingAction {
  /** True from the start until the promise settles. */
  busy: boolean;
  /** The line to show after the last run ("Checked 12:00:01: still failing: ..."), undefined before the first run. */
  line: string | undefined;
  /** Starts the action; ignored while one runs. */
  start: () => void;
}

/**
 * The one mechanism behind "every button gives feedback": runs `action` (which may return a promise of an ActionResult), reports `busy` while it runs and a
 * `line` with the time and the result when it ends. A rejection is a failure with the error text. The latest `action` is called.
 */
export function usePendingAction(action: () => ActionOutcome): PendingAction {
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<string | undefined>(undefined);
  const latest = useRef(action);
  latest.current = action;
  const running = useRef(false);
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const start = useCallback(() => {
    if (running.current) {
      return;
    }
    running.current = true;
    clearTimeout(timer.current);
    setBusy(true);
    setLine(undefined);
    const finish = (result: ActionResult): void => {
      running.current = false;
      if (!mounted.current) {
        return;
      }
      setBusy(false);
      setLine(checkedLine(result, new Date()));
      if (result.ok) {
        timer.current = setTimeout(() => setLine(undefined), RESULT_MS);
      }
    };
    const failed = (error: unknown): void => finish({ ok: false, message: getErrorMessage(error) });
    const finishQuietly = (): void => {
      running.current = false;
      if (mounted.current) {
        setBusy(false);
      }
    };
    try {
      const outcome = latest.current();
      if (outcome === undefined) {
        // A quick action with no result to wait for: nothing to report.
        finishQuietly();
        return;
      }
      Promise.resolve(outcome).then((value) => (value === undefined ? finishQuietly() : finish(value)), failed);
    } catch (error) {
      failed(error);
    }
  }, []);

  return { busy, line, start };
}
