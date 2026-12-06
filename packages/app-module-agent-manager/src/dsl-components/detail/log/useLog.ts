import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { LogEntry, LogOk, LogResponse } from '../deps.js';
import { requestJson } from '../deps.js';
import type { ActionResult } from '../deps.js';
import { initialLogState, logReducer, type LogState } from './logReducer.js';
import { LOCATE_PAGE_LIMIT, PAGE_LIMIT, POLL_MS } from './sizes.js';

/** What went wrong, with what to do. The entries already shown stay on screen. */
export interface LogProblem {
  /** Machine code of the API ('transcript-unreadable', ...), absent for a network failure. */
  code?: string;
  message: string;
  hint: string;
  /** 'older': loading older entries failed; 'poll': the live refresh failed. */
  source: 'poll' | 'older';
}

/** How a search back through the transcript ended. */
export type OlderSearch = { status: 'reached' | 'start' | 'bound' | 'cancelled'; pages: number } | { status: 'error'; pages: number; message: string; hint: string };

export interface OlderSearchOptions {
  signal: AbortSignal;
  /** Most pages one search loads before it stops and says so. */
  maxPages: number;
  /** Called after each page: how many pages so far and the offset of the oldest entry held. */
  onPage: (page: number, oldestOffset: number | undefined) => void;
  /** Called with the entries of each page just loaded: true ends the search there (status 'reached'), so no page behind the one that holds the target is requested. */
  stopWhen?: (page: readonly LogEntry[]) => boolean;
}

export interface LogFeed {
  state: LogState;
  problem: LogProblem | undefined;
  loadingOlder: boolean;
  /** Ask the server again now (the Retry button). Settles with what the new answer said, so the button can show it. */
  retry: () => Promise<ActionResult>;
  loadOlder: () => void;
  /**
   * Loads older pages (500 entries each, one request at a time) until an entry at or before `offset` is held, the start of the transcript, the page bound, or
   * the signal. Used to bring a call that is far back into the log; the entries stay in place for the user afterwards.
   */
  loadOlderUntil: (offset: number, options: OlderSearchOptions) => Promise<OlderSearch>;
}

function problemOf(source: LogProblem['source'], answer: Exclude<LogResponse, LogOk>): LogProblem {
  const { code, message, hint } = answer.error;
  return { code, message, hint, source };
}

/**
 * The log of one session: the newest entries first, then `after=<cursor>` every POLL_MS while the tab is visible (paused when hidden, an immediate refresh
 * when it shows again). A stale cursor reloads the tail once by itself; a second one, or an unreadable transcript, is a problem the viewer shows next to the
 * entries it already has. Keyed by session id: another session starts from scratch and an answer for the previous one is dropped.
 */
export function useLog(sessionId: string): LogFeed {
  const [state, dispatch] = useReducer(logReducer, initialLogState);
  const [problem, setProblem] = useState<LogProblem | undefined>(undefined);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const olderCursor = useRef<string | null>(null);
  const olderBusy = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);
  const pollNow = useRef<() => Promise<ActionResult>>(() => Promise.resolve({ ok: false, message: 'the log is not loaded yet' }));
  olderCursor.current = state.olderCursor;
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    const base = `/sessions/${encodeURIComponent(sessionId)}/log`;
    let cursor: string | null = null;
    let staleRetried = false;
    let inflight: Promise<ActionResult> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    dispatch({ type: 'reset' });
    setProblem(undefined);
    olderBusy.current = false;
    setLoadingOlder(false);

    const schedule = (ms: number): void => {
      clearTimeout(timer);
      timer = setTimeout(() => void run(), ms);
    };

    // One request at a time: a call while one runs gets the result of that one.
    const run = (): Promise<ActionResult> => {
      if (controller.signal.aborted) {
        return Promise.resolve({ ok: false, message: 'the log view was closed' });
      }
      if (inflight !== undefined) {
        return inflight;
      }
      if (document.hidden) {
        // Paused: the visibility listener refreshes at once when the tab shows again.
        return Promise.resolve({ ok: false, message: 'this page is hidden, so nothing was asked. Show the tab and try again' });
      }
      inflight = poll().finally(() => {
        inflight = undefined;
      });
      return inflight;
    };

    const poll = async (): Promise<ActionResult> => {
      let outcome: ActionResult = { ok: true };
      const first = cursor === null;
      const query = first ? `limit=${PAGE_LIMIT}` : `limit=${PAGE_LIMIT}&after=${encodeURIComponent(cursor ?? '')}`;
      const result = await requestJson<LogResponse>(`${base}?${query}`, { signal: controller.signal });
      if (controller.signal.aborted) {
        return { ok: false, message: 'the log view was closed' };
      }
      let next = POLL_MS;
      if (!result.ok) {
        outcome = { ok: false, message: result.text };
        setProblem({ message: result.text, hint: 'The log refreshes by itself every few seconds; use Retry to ask now.', source: 'poll' });
      } else if (!result.value.ok) {
        const answer = result.value;
        if (answer.error.code === 'cursor-stale' && !staleRetried) {
          // The transcript was replaced: read the newest entries again, once, without bothering the user.
          staleRetried = true;
          cursor = null;
          next = 0;
        } else {
          // violations-suppress: ts/no-err-message-direct a field of an API response body, not a caught Error
          outcome = { ok: false, message: answer.error.message };
          setProblem(problemOf('poll', answer));
        }
      } else {
        const answer = result.value;
        dispatch({ type: first ? 'tail' : 'after', answer });
        const advanced = answer.cursor !== null && answer.cursor !== cursor;
        cursor = answer.cursor ?? cursor;
        setProblem(undefined);
        if (!first) {
          staleRetried = false;
        }
        if (answer.more && !first && !advanced) {
          // The server says there is more but the cursor did not move: never re-ask at once, back off to the normal pace and say so.
          outcome = { ok: false, message: 'The log reader did not advance (the cursor stayed the same while more was announced)' };
          setProblem({ message: 'The log reader did not advance (the cursor stayed the same while more was announced).', hint: 'It retries at the normal pace; report it if it persists.', source: 'poll' });
          next = POLL_MS;
        } else {
          next = answer.more ? 0 : POLL_MS;
        }
      }
      schedule(next);
      return outcome;
    };

    const onVisibility = (): void => {
      if (!document.hidden) {
        clearTimeout(timer);
        void run();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    pollNow.current = () => {
      clearTimeout(timer);
      return run();
    };
    void run();
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [sessionId]);

  const retry = useCallback(() => pollNow.current(), []);

  const loadOlderResult = useCallback((): Promise<ActionResult> => {
    const before = olderCursor.current;
    const controller = controllerRef.current;
    if (before === null || olderBusy.current || controller === null) {
      return Promise.resolve({ ok: false, message: 'older entries are being loaded already, or there are none left' });
    }
    olderBusy.current = true;
    setLoadingOlder(true);
    return requestJson<LogResponse>(`/sessions/${encodeURIComponent(sessionId)}/log?limit=${PAGE_LIMIT}&before=${encodeURIComponent(before)}`, { signal: controller.signal }).then((result): ActionResult => {
      olderBusy.current = false;
      if (controller.signal.aborted) {
        return { ok: false, message: 'the log view was closed' };
      }
      setLoadingOlder(false);
      if (!result.ok) {
        setProblem({ message: result.text, hint: 'Older entries could not be loaded; use Retry.', source: 'older' });
        return { ok: false, message: result.text };
      }
      if (!result.value.ok) {
        setProblem(problemOf('older', result.value));
        // violations-suppress: ts/no-err-message-direct a field of an API response body, not a caught Error
        return { ok: false, message: result.value.error.message };
      }
      dispatch({ type: 'older', answer: result.value });
      setProblem((previous) => (previous?.source === 'older' ? undefined : previous));
      return { ok: true };
    });
  }, [sessionId]);
  const loadOlder = useCallback(() => void loadOlderResult(), [loadOlderResult]);

  const loadOlderUntil = useCallback(
    async (offset: number, options: OlderSearchOptions): Promise<OlderSearch> => {
      const controller = controllerRef.current;
      if (controller === null) {
        return { status: 'error', pages: 0, message: 'The log is not loaded yet.', hint: 'Wait for the log to appear, then try again.' };
      }
      // A page already being loaded by the scroll finishes first: two requests for the same cursor would put the same entries twice.
      while (olderBusy.current && !options.signal.aborted && !controller.signal.aborted) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      // Aborted while waiting: this call never owned the lock, so it must not touch it (only the owner clears it).
      if (options.signal.aborted || controller.signal.aborted) {
        return { status: 'cancelled', pages: 0 };
      }
      olderBusy.current = true;
      setLoadingOlder(true);
      let pages = 0;
      try {
        let cursor = olderCursor.current;
        // Starts from what is held: with everything loaded already, the real situation is told instead of "changed while searching".
        let oldest: number | undefined = stateRef.current.entries[0]?.offset;
        while (cursor !== null) {
          if (options.signal.aborted) {
            return { status: 'cancelled', pages };
          }
          if (pages >= options.maxPages) {
            return { status: 'bound', pages };
          }
          const result = await requestJson<LogResponse>(`/sessions/${encodeURIComponent(sessionId)}/log?limit=${LOCATE_PAGE_LIMIT}&before=${encodeURIComponent(cursor)}`, { signal: options.signal });
          // An aborted request resolves with an EMPTY text; a real failure keeps its text and is reported even when an abort followed.
          if (!result.ok && result.text === '' && (controller.signal.aborted || options.signal.aborted)) {
            return { status: 'cancelled', pages };
          }
          if (result.ok && (controller.signal.aborted || options.signal.aborted)) {
            return { status: 'cancelled', pages };
          }
          if (!result.ok) {
            return { status: 'error', pages, message: result.text, hint: 'Older entries could not be loaded; try again.' };
          }
          if (!result.value.ok) {
            const { message, hint } = result.value.error;
            return { status: 'error', pages, message, hint };
          }
          pages += 1;
          dispatch({ type: 'older', answer: result.value });
          cursor = result.value.olderCursor;
          olderCursor.current = cursor;
          oldest = result.value.entries[0]?.offset ?? oldest;
          options.onPage(pages, oldest);
          if (options.stopWhen?.(result.value.entries) === true) {
            return { status: 'reached', pages };
          }
          if (oldest !== undefined && oldest <= offset) {
            return { status: 'reached', pages };
          }
        }
        return oldest !== undefined && oldest <= offset ? { status: 'reached', pages } : { status: 'start', pages };
      } finally {
        olderBusy.current = false;
        setLoadingOlder(false);
      }
    },
    [sessionId],
  );

  const retryAll = useCallback((): Promise<ActionResult> => (problem?.source === 'older' ? loadOlderResult() : retry()), [problem, loadOlderResult, retry]);

  return { state, problem, loadingOlder, retry: retryAll, loadOlder, loadOlderUntil };
}
