import { useCallback, useEffect, useRef, useState } from 'react';
import { failureText } from '#dsl-components/data/http.js';
import { useGuardrailsFeed, type OwnedSourceValue } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import type { OwnedSessionDto } from '#dsl-components/shared.js';

export interface OwnedSessionState {
  /** The daemon's record of the session (resumable, permission mode, exit, leftover process...); undefined until the first answer for THIS session. */
  dto?: OwnedSessionDto;
  /** Why the record could not be read, with what to do; empty when fine. */
  error: string;
  refresh: () => void;
}

/** What the hook says for one answer of the `owned` source for ONE session. */
function readOf(answer: OwnedSourceValue, sessionId: string): { dto?: OwnedSessionDto; error: string } {
  if (!answer.ok) {
    return { error: failureText(answer, 200) };
  }
  const dto = answer.sessions.find((candidate) => candidate.id.toLowerCase() === sessionId.toLowerCase());
  return dto === undefined ? { error: `The daemon does not know the session ${sessionId}: it may have been forgotten. Reload the page.` } : { dto, error: '' };
}

/** The answer on hand when a session was selected: it was read before this session was, so it never speaks for it (a resume could otherwise carry its leftover pid). */
interface Baseline {
  sessionId: string;
  answer: OwnedSourceValue | undefined;
}

/**
 * The daemon's record of one owned session: the page source `owned` (GET /owned, the daemon caches it for 1.5 s), nothing here requests. It is asked again on
 * selection (not at the first mount while the page's own load is still in flight), when the owned state of the row changes, and on `refresh()` (not on the 5 s tick). The row of the list already says the state; this is what the header
 * needs on top (can it be resumed, which mode it runs in, why it exited). For a newly selected session id the hook answers empty until an answer newer than the
 * selection arrives; a failed read keeps the previous record of the same session on screen next to its error. Disabled: empty, nothing is asked.
 */
export function useOwnedSession(sessionId: string, ownedState: string | undefined, enabled: boolean): OwnedSessionState {
  const { owned, refresh: refreshSource, selectionUntouched } = useGuardrailsFeed();
  const [tick, setTick] = useState(0);
  const [baseline, setBaseline] = useState<Baseline>({ sessionId, answer: selectionUntouched ? undefined : owned });
  if (baseline.sessionId !== sessionId) {
    setBaseline({ sessionId, answer: selectionUntouched ? undefined : owned });
  }
  // The refresh of the page may change identity at each render: the effect below must not run again for it.
  const ask = useRef(refreshSource);
  ask.current = refreshSource;
  // What the page source holds now, read by the effect without making it depend on it.
  const held = useRef({ owned, selectionUntouched });
  held.current = { owned, selectionUntouched };
  // Set at the first enabled run of the effect.
  const started = useRef(false);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const first = !started.current;
    started.current = true;
    // The very first run, when the page's own load of `owned` is the answer (it was requested after this selection: the page opened on it, or it is still in flight): a second request would double it.
    if (first && (held.current.selectionUntouched || held.current.owned === undefined)) {
      return;
    }
    ask.current('owned');
  }, [sessionId, ownedState, enabled, tick]);
  // The last good record, kept while a later read of the same session fails.
  const [lastGood, setLastGood] = useState<{ sessionId: string; dto: OwnedSessionDto } | undefined>(undefined);
  const refresh = useCallback(() => setTick((value) => value + 1), []);

  const fresh = enabled && owned !== undefined && baseline.sessionId === sessionId && owned !== baseline.answer;
  if (!fresh) {
    return { error: '', refresh };
  }
  const read = readOf(owned, sessionId);
  if (read.dto !== undefined) {
    if (lastGood?.dto !== read.dto) {
      setLastGood({ sessionId, dto: read.dto });
    }
    return { dto: read.dto, error: '', refresh };
  }
  const kept = lastGood?.sessionId === sessionId ? lastGood.dto : undefined;
  return { ...(kept === undefined ? {} : { dto: kept }), error: read.error, refresh };
}
