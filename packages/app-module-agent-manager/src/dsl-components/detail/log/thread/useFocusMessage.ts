import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Row } from '../rows/grouping.js';
import { LOCATE_MAX_PAGES } from '../body/sizes.js';
import type { useLog } from '../useLog.js';

export const ANCHOR_NOT_IN_LOG =
  'The message this thread was started from is not in the log: the transcript of the original may have been rewritten, or the message is further back than the pages searched. Open the original and scroll to it by hand.';

type SearchEnd = { id: string; kind: 'exhausted' | 'bound' | 'error'; message?: string; hint?: string };

/** What the banner says when the search for the anchor row ended without it: the three outcomes are told apart, each with what to do. */
function anchorNoteOf(ended: SearchEnd): { variant: 'warning' | 'danger'; text: string } {
  if (ended.kind === 'error') {
    return { variant: 'danger', text: `Looking for the message this thread was started from failed: ${ended.message ?? 'unknown error'} ${ended.hint ?? ''}`.trim() };
  }
  if (ended.kind === 'bound') {
    return { variant: 'warning', text: `The search stopped after ${LOCATE_MAX_PAGES} pages without finding the message this thread was started from. Use "Load older entries" at the top of the log to keep going, or open the original and scroll to it by hand.` };
  }
  return { variant: 'warning', text: ANCHOR_NOT_IN_LOG };
}

interface FocusInput {
  focusMessageId: string | undefined;
  rows: readonly Row[];
  loaded: boolean;
  olderCursor: string | null;
  loadOlderUntil: ReturnType<typeof useLog>['loadOlderUntil'];
  scroller: RefObject<HTMLDivElement | null>;
  /** The rows of the call that started the selected sub-agent. */
  subagentHot: ReadonlySet<string>;
}

/**
 * The link back from a thread: the row of the anchor message. Searched in the loaded entries, then in older pages (bounded, once per message); said when absent.
 * Once found the row pulses and scrolls into view.
 */
export function useFocusMessage({ focusMessageId, rows, loaded, olderCursor, loadOlderUntil, scroller, subagentHot }: FocusInput) {
  const focusRowKey = useMemo(() => (focusMessageId === undefined ? undefined : rows.find((row) => row.type === 'entry' && row.entry.uuid === focusMessageId)?.key), [focusMessageId, rows]);
  const [focusPulse, setFocusPulse] = useState(0);
  const [searchEnded, setSearchEnded] = useState<SearchEnd | undefined>(undefined);
  const pulsedFor = useRef<string | undefined>(undefined);
  const searchedFor = useRef<string | undefined>(undefined);
  const searchAbort = useRef<AbortController | null>(null);
  useEffect(() => {
    if (focusMessageId === undefined || !loaded) {
      return;
    }
    if (focusRowKey !== undefined) {
      if (pulsedFor.current !== focusMessageId) {
        pulsedFor.current = focusMessageId;
        setFocusPulse((current) => current + 1);
      }
      return;
    }
    if (searchedFor.current === focusMessageId) {
      return;
    }
    searchedFor.current = focusMessageId;
    if (olderCursor === null) {
      setSearchEnded({ id: focusMessageId, kind: 'exhausted' });
      return;
    }
    // The search loads page after page, which changes `olderCursor`: it must not be cancelled by this effect running again (only a new message or the end of the viewer ends it).
    searchAbort.current?.abort();
    const controller = new AbortController();
    searchAbort.current = controller;
    // Stops at the page that holds the message (stopWhen), never pages on after it; the end of the transcript, the page bound and a failed page are three different notes.
    const focusId = focusMessageId;
    void loadOlderUntil(0, { signal: controller.signal, maxPages: LOCATE_MAX_PAGES, onPage: () => undefined, stopWhen: (page) => page.some((entry) => entry.uuid === focusId) }).then((result) => {
      if (result.status === 'error') {
        setSearchEnded({ id: focusId, kind: 'error', message: result.message, hint: result.hint });
      } else if (result.status === 'bound') {
        setSearchEnded({ id: focusId, kind: 'bound' });
      } else if (result.status === 'start' || result.status === 'reached') {
        // Everything was loaded (or the message was in the last page: then its row exists and the note is not shown).
        setSearchEnded({ id: focusId, kind: 'exhausted' });
      }
    });
  }, [focusMessageId, focusRowKey, loaded, olderCursor, loadOlderUntil]);
  useEffect(() => () => searchAbort.current?.abort(), []);
  useEffect(() => {
    if (focusPulse === 0) {
      return;
    }
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = window.requestAnimationFrame(() => scroller.current?.querySelector('[data-focus-hot="true"]')?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }));
    return () => window.cancelAnimationFrame(frame);
  }, [focusPulse, scroller]);
  const anchorNote = focusMessageId === undefined || focusRowKey !== undefined || searchEnded?.id !== focusMessageId ? undefined : anchorNoteOf(searchEnded);
  const hot = useMemo(() => (focusRowKey !== undefined && focusPulse > 0 ? new Set([...subagentHot, focusRowKey]) : subagentHot), [subagentHot, focusRowKey, focusPulse]);
  return { focusRowKey, focusPulse, anchorNote, hot };
}
