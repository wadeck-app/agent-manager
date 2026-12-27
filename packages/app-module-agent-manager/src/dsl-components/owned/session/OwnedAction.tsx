import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

/** An action of the header of an owned session that is running (its request is in flight): the composer says so and pauses Send. */
export type OwnedAction = 'handover-terminal' | 'handover-web' | 'resume' | 'stop' | 'interrupt';

const PAUSED = 'Sending is paused until it is done; your draft is kept.';
// A resume leaves the field disabled (the session is not alive yet): the text does not claim the field stays usable.
const PAUSED_FIELD_OFF = 'Typing and sending are paused until it is done; what you already typed is kept.';

/** What the banner above the send row says per action: what is happening, what to expect. */
export const OWNED_ACTION_TEXT: Record<OwnedAction, string> = {
  'handover-terminal': `Handing over to Terminal: the Web host is being stopped and a terminal is started with the same conversation. ${PAUSED}`,
  'handover-web': `Handing over to Web: the terminal is being ended and the session restarted here with the same conversation. ${PAUSED}`,
  resume: `Resuming the session: Claude Code is reloading the conversation. ${PAUSED_FIELD_OFF}`,
  stop: `Stopping the session: its process is being ended, the conversation stays on disk. ${PAUSED}`,
  interrupt: `Interrupting the running turn: the current work is being aborted. ${PAUSED}`,
};

/** The reason on the disabled Send button (its tooltip). */
export const OWNED_ACTION_SEND_REASON: Record<OwnedAction, string> = {
  'handover-terminal': 'A hand-over to Terminal is running: Send is available when it is done. Your draft is kept.',
  'handover-web': 'A hand-over to Web is running: Send is available when it is done. Your draft is kept.',
  resume: 'The session is being resumed: Send is available when it is done. Your draft is kept.',
  stop: 'The session is being stopped: Send is available when it is done. Your draft is kept.',
  interrupt: 'The running turn is being interrupted: Send is available when it is done. Your draft is kept.',
};

interface Reporter {
  report: (source: string, action: OwnedAction | undefined) => void;
}

const ActionContext = createContext<OwnedAction | undefined>(undefined);
const ReporterContext = createContext<Reporter | null>(null);

/**
 * Shares the action in flight between the header (which runs it) and the composer (a sibling in the detail pane). One entry per source, so two actions
 * that overlap never clear each other; the composer shows the action of the OLDEST SOURCE (the order of first arrival). A source that changes its action keeps its
 * rank; one that ended and reports again is the newest. Without a provider (a bare component) nothing is shared and nothing shows.
 */
export function OwnedActionProvider({ children }: { children: ReactNode }) {
  // An array, not an object: the order of arrival is the rank (an object would reorder integer-like keys).
  const [bySource, setBySource] = useState<ReadonlyArray<readonly [string, OwnedAction]>>([]);
  const report = useCallback((source: string, action: OwnedAction | undefined): void => {
    setBySource((previous) => {
      const index = previous.findIndex(([name]) => name === source);
      if (index < 0) {
        return action === undefined ? previous : [...previous, [source, action]];
      }
      if (previous[index]?.[1] === action) {
        return previous;
      }
      // The source is already ranked: its new action replaces the old one in place, or it leaves.
      return action === undefined ? previous.filter(([name]) => name !== source) : previous.map((entry, at) => (at === index ? ([source, action] as const) : entry));
    });
  }, []);
  const reporter = useMemo(() => ({ report }), [report]);
  const current = bySource[0]?.[1];
  return (
    <ReporterContext.Provider value={reporter}>
      <ActionContext.Provider value={current}>{children}</ActionContext.Provider>
    </ReporterContext.Provider>
  );
}

/** The action of the header that is running now, or undefined. */
export function useOwnedAction(): OwnedAction | undefined {
  return useContext(ActionContext);
}

/** Says that `source` runs `action` (undefined: it ended). Cleared when the component goes away. */
export function useReportOwnedAction(source: string, action: OwnedAction | undefined): void {
  const reporter = useContext(ReporterContext);
  useEffect(() => {
    reporter?.report(source, action);
  }, [reporter, source, action]);
  // Cleared only when the component goes away (not at each change of action: a clear then a report would send the source to the back of the line).
  useEffect(() => {
    if (reporter === null) {
      return undefined;
    }
    return () => reporter.report(source, undefined);
  }, [reporter, source]);
}
