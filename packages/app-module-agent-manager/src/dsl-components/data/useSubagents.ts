import { useCallback, useEffect, useState } from 'react';
import type { LogResponse, SubagentDto } from '../shared.js';
import type { ActionResult } from '../ui/actionResult.js';
import { useSettlers } from '../ui/useSettlers.js';
import { requestJson } from './http.js';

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
  const [state, setState] = useState<SubagentsState>({ status: 'loading' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const controller = new AbortController();
    // A retry after a failure keeps the failure on screen: its Retry button stays and says what the new answer was.
    setState((before) => (before.status === 'failed' ? before : { status: 'loading' }));
    void requestJson<LogResponse>(`/sessions/${encodeURIComponent(sessionId)}/log?limit=1`, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) {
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
    return () => controller.abort();
  }, [sessionId, enabled, tick, settle]);
  const retry = useCallback(() => {
    const answered = wait();
    setTick((value) => value + 1);
    return answered;
  }, [wait]);
  return { state, retry };
}
