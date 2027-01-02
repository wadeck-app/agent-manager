import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_MARK_PREFS, MARK_KINDS, markProblemText, readMarkPrefs, saveMarkPrefs, type MarkKind, type MarkPref, type MarkPrefs } from '#dsl-components/logic/log/logMarkPrefs.js';

export interface LogMarkPrefsFeed {
  prefs: MarkPrefs;
  /** A sentence when the saved choices were invalid or could not be saved; empty otherwise. */
  problem: string;
  change: (kind: MarkKind, patch: Partial<MarkPref>) => void;
  reset: () => void;
  isDefault: boolean;
}

interface State {
  prefs: MarkPrefs;
  problem: string;
}

/** The newest choices of this page (also when the storage refused them), the base of the next change. */
let latest: MarkPrefs | undefined;
let warned = false;
/** One console.warn per page load: the sentence in the popup is for the user, this one for whoever debugs. */
function load(): State {
  const { prefs, problems } = readMarkPrefs();
  latest = prefs;
  if (problems.length === 0) {
    return { prefs, problem: '' };
  }
  const problem = markProblemText(problems);
  if (!warned) {
    warned = true;
    console.warn(`[agent-manager] ${problem}`);
  }
  return { prefs, problem };
}

/** Every user of the hook in this page (the popup of the header and the marks of the log): a change made in one reaches the others at once (the storage event only reaches other tabs). */
const peers = new Set<(state: State) => void>();

/** The choices of the scrollbar marks, a setter that remembers them (localStorage), and the follow-up of the other tabs and of the other users of this hook. */
export function useLogMarkPrefs(): LogMarkPrefsFeed {
  const [state, setState] = useState<State>(load);
  useEffect(() => {
    const onStorage = (event: StorageEvent): void => {
      if (event.key === null || event.key === 'agent-manager.log-marks.v1') {
        setState(load());
      }
    };
    window.addEventListener('storage', onStorage);
    peers.add(setState);
    return () => {
      window.removeEventListener('storage', onStorage);
      peers.delete(setState);
    };
  }, []);
  const apply = useCallback((prefs: MarkPrefs) => {
    latest = prefs;
    const saveProblem = saveMarkPrefs(prefs) ?? '';
    peers.forEach((peer) => peer({ prefs, problem: saveProblem }));
  }, []);
  const change = useCallback(
    (kind: MarkKind, patch: Partial<MarkPref>) => {
      // The newest state, not this render's: two quick changes never undo each other.
      const current = latest ?? readMarkPrefs().prefs;
      apply({ ...current, [kind]: { ...current[kind], ...patch } });
    },
    [apply],
  );
  const reset = useCallback(() => apply(DEFAULT_MARK_PREFS), [apply]);
  const isDefault = MARK_KINDS.every((kind) => state.prefs[kind].show === DEFAULT_MARK_PREFS[kind].show && state.prefs[kind].color === DEFAULT_MARK_PREFS[kind].color);
  return { prefs: state.prefs, problem: state.problem, change, reset, isDefault };
}
