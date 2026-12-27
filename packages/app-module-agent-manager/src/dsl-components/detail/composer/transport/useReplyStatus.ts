import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActionResult } from '#dsl-components/detail/deps.js';
import { runAction } from '#dsl-components/detail/deps.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import type { ReplyStatusOk, ReplyStatusResponse } from '#dsl-components/detail/deps.js';

export const STATUS_POLL_MS = 2000;

export interface ReplyStatusState {
  /** No answer yet. */
  loading: boolean;
  /** The last good answer. Kept when a later poll fails (then `error` is set too). */
  status?: ReplyStatusOk;
  /** Why the status could not be read, with what to do. */
  error?: string;
  /** Asks again now. The promise settles with what the new answer said (ok, or the new reason), so a button can show it. */
  refresh: () => Promise<ActionResult>;
}

/**
 * GET /sessions/:id/reply/status: once on mount, again on `refresh()` (which also restarts the loop), then every STATUS_POLL_MS as long as `follow` says
 * the last answer holds something not final yet (`probeAll` asks the server to probe every transport, not only the selected one: the transport menu is open) and the tab is visible (a hidden tab skips the request). The next request starts when the previous answer arrived.
 */
export function useReplyStatus(sessionId: string, follow: (status: ReplyStatusOk | undefined) => boolean, probeAll = false): ReplyStatusState {
  const followRef = useRef(follow);
  // The page's `$queries.readReplyStatus` / `readReplyStatusAll` (a ref: the runner may change identity per render without restarting the poll).
  const feedActions = useFeedActions();
  const actionsRef = useRef(feedActions);
  actionsRef.current = feedActions;
  followRef.current = follow;
  const last = useRef<ReplyStatusOk | undefined>(undefined);
  const [state, setState] = useState<Omit<ReplyStatusState, 'refresh'>>({ loading: true });
  const [tick, setTick] = useState(0);
  // The callers of `refresh` waiting for the next answer; a request replaced by a newer one leaves them for the newer one.
  const waiters = useRef<Array<(result: ActionResult) => void>>([]);
  const settle = (result: ActionResult): void => {
    const waiting = waiters.current;
    waiters.current = [];
    for (const resolve of waiting) {
      resolve(result);
    }
  };
  const settleRef = useRef(settle);
  settleRef.current = settle;

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async (): Promise<void> => {
      if (document.visibilityState !== 'hidden') {
        const result = await runAction<ReplyStatusResponse>(() => (probeAll ? actionsRef.current.readReplyStatusAll : actionsRef.current.readReplyStatus)({ sessionId }));
        if (controller.signal.aborted) {
          return;
        }
        if (!result.ok) {
          setState((previous) => ({ ...previous, loading: false, error: result.text }));
          settleRef.current({ ok: false, message: result.text });
        } else if (!result.value.ok) {
          const { message, hint } = result.value.error;
          const text = `${message.replace(/\.$/, '')}. ${hint}`;
          setState((previous) => ({ ...previous, loading: false, error: text }));
          settleRef.current({ ok: false, message: text });
        } else {
          last.current = result.value;
          setState({ loading: false, status: result.value });
          settleRef.current({ ok: true, message: 'the reply status was read' });
        }
      } else {
        settleRef.current({ ok: false, message: 'this page is hidden, so nothing was asked. Show the tab and try again' });
      }
      if (followRef.current(last.current)) {
        timer = setTimeout(() => void run(), STATUS_POLL_MS);
      }
    };
    void run();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [sessionId, tick, probeAll]);

  const refresh = useCallback(
    () =>
      new Promise<ActionResult>((resolve) => {
        waiters.current.push(resolve);
        setTick((value) => value + 1);
      }),
    [],
  );
  return { ...state, refresh };
}
