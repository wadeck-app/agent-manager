import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { EntryLimits, EntryResponse, LogEntry } from '#dsl-components/detail/deps.js';
import { runAction } from '#dsl-components/detail/deps.js';
import { useFeedActions, type FeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { LogSessionContext } from '../LogSessionContext.js';

/** The full content of one shortened entry, fetched on the first click and kept for the next ones. */
export interface FullEntry {
  /** True while the full content replaces the preview. */
  shown: boolean;
  loading: boolean;
  /** Why the last fetch failed, with what to do (the server's message and hint); undefined when there was no failure. */
  error: string | undefined;
  /** The entry as the server sends it whole (fields that stay capped keep their `*Truncated` flag), once fetched. */
  full: LogEntry | undefined;
  limits: EntryLimits | undefined;
  /** Shows the full content (fetching it the first time), or folds back to the preview. */
  toggle: () => void;
}

const NO_SESSION = 'This view does not know which session the entry belongs to, so the full content cannot be fetched. Reload the page.';

/** Runs GET /sessions/:id/log/entry for an entry of the log (see commons/api.ts): the same read with `resultOffset` when the result of a tool call is in another line. */
function readEntry(actions: FeedActions, sessionId: string, entry: LogEntry): Promise<unknown> {
  const { key, offset } = entry;
  return entry.kind === 'tool-call' && entry.resultOffset !== undefined
    ? actions.readLogEntryResult({ sessionId, key, offset, resultOffset: entry.resultOffset })
    : actions.readLogEntry({ sessionId, key, offset });
}

/**
 * One click on "Shortened: show the full ..." fetches the whole entry from the server (one request, then kept) and the row swaps its preview for it; a second
 * click folds back. A failure is never silent: `error` says what happened and what to do, and the next click asks again. The fetched copy is dropped when the
 * entry is not the same any more (its result arrived since).
 */
export function useFullEntry(entry: LogEntry): FullEntry {
  const sessionId = useContext(LogSessionContext);
  const actions = useFeedActions();
  const [shown, setShown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [fetched, setFetched] = useState<{ stamp: string; entry: LogEntry; limits: EntryLimits } | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const stamp = `${entry.key}|${entry.kind === 'tool-call' ? (entry.resultOffset ?? '') : ''}`;
  const current = fetched !== undefined && fetched.stamp === stamp ? fetched : undefined;

  const toggle = useCallback(() => {
    if (shown) {
      setShown(false);
      return;
    }
    if (current !== undefined) {
      setShown(true);
      return;
    }
    if (loading) {
      return;
    }
    if (sessionId === undefined) {
      setError(NO_SESSION);
      return;
    }
    setLoading(true);
    setError(undefined);
    void runAction<EntryResponse>(() => readEntry(actions, sessionId, entry)).then((result) => {
      if (!mounted.current) {
        return;
      }
      setLoading(false);
      if (!result.ok) {
        setError(result.text);
      } else if (!result.value.ok) {
        const { message, hint } = result.value.error;
        setError(hint === '' || message.includes(hint) ? message : `${message.replace(/\.$/, '')}. ${hint}`);
      } else {
        setFetched({ stamp, entry: result.value.entry, limits: result.value.limits });
        setShown(true);
      }
    });
  }, [shown, current, loading, sessionId, entry, stamp, actions]);

  return { shown: shown && current !== undefined, loading, error, full: current?.entry, limits: current?.limits, toggle };
}
