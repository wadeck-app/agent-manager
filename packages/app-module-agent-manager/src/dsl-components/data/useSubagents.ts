import { useCallback, useEffect, useRef, useState } from 'react';
import type { LogResponse, SubagentDto } from '../shared.js';
import type { ActionResult } from '../ui/actions/actionResult.js';
import { useSettlers } from '../ui/actions/useSettlers.js';
import { useFeedActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { runAction } from './http.js';

export type SubagentsState =
  | { status: 'loading' }
  | { status: 'ready'; subagents: SubagentDto[]; note: string }
  | { status: 'failed'; text: string };

/**
 * The sub-agent tree of one session, fetched once when `enabled` turns true (a session expanded in the tree list), through the cheapest log request
 * (one entry): the route sends the whole tree with any answer. `retry` asks again after a failure.
 */
export function useSubagents(sessionId: string, enabled: boolean): { state: SubagentsState; retry: () => Promise<ActionResult> } {
  const { wait, settle } = useSettlers();
  const actions = useFeedActions();
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const [state, setState] = useState<SubagentsState>({ status: 'loading' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    // The read is not cancellable (a page action): an answer that arrives after the unmount or a newer run is dropped.
    let current = true;
    // A retry after a failure keeps the failure on screen: its Retry button stays and says what the new answer was.
    setState((before) => (before.status === 'failed' ? before : { status: 'loading' }));
    void runAction<LogResponse>(() => actionsRef.current.readLog({ sessionId, limit: 1 })).then((result) => {
      if (!current) {
        return;
      }
      if (!result.ok) {
        setState({ status: 'failed', text: result.text });
        settle({ ok: false, message: result.text });
      } else if (!result.value.ok) {
        const { message, hint } = result.value.error;
        setState({ status: 'failed', text: `${message}. ${hint}` });
        settle({ ok: false, message: `${message}. ${hint}` });
      } else {
        setState({ status: 'ready', subagents: result.value.subagents, note: result.value.subagentsNote });
        settle({ ok: true });
      }
    });
    return () => {
      current = false;
    };
  }, [sessionId, enabled, tick, settle]);
  const retry = useCallback(() => {
    const answered = wait();
    setTick((value) => value + 1);
    return answered;
  }, [wait]);
  return { state, retry };
}
