import { useEffect, useMemo, useRef, useState } from 'react';
import { threadAnchorOf } from '#dsl-components/detail/deps.js';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { LOCATE_MAX_PAGES } from '../body/sizes.js';
import type { useLog } from '../useLog.js';

/** What the address's thread link resolves to: the log is still being searched, the message to open the dialog on, or why there is none (said to the user, never dropped). */
export type ThreadAnchorState = { phase: 'none' } | { phase: 'searching' } | { phase: 'found'; uuid: string; text: string } | { phase: 'missing'; text: string };

interface Input {
  /** The message id of the address (undefined: no thread link). */
  id: string | undefined;
  entries: readonly LogEntry[];
  loaded: boolean;
  olderCursor: string | null;
  loadOlderUntil: ReturnType<typeof useLog>['loadOlderUntil'];
}

const FIX = 'Close this link to carry on, or open the thread button of a message of the log.';

/**
 * The message of `?thread=<id>`: searched in the loaded entries, then in the older pages (bounded, once per id, like the link back from a thread). A message that is
 * found but cannot start a thread (a tool call, a message without uuid) and a message that is not in the log are both `missing`, with the reason and the fix.
 */
export function useThreadAnchor({ id, entries, loaded, olderCursor, loadOlderUntil }: Input): ThreadAnchorState {
  const entry = useMemo(() => (id === undefined ? undefined : entries.find((candidate) => candidate.uuid === id)), [id, entries]);
  const [ended, setEnded] = useState<{ id: string; text: string } | undefined>(undefined);
  const searchedFor = useRef<string | undefined>(undefined);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    if (id === undefined || !loaded || entry !== undefined || searchedFor.current === id) {
      return;
    }
    searchedFor.current = id;
    const notInLog = `The link points to the message ${id}, which is not in the log of this session (the link may come from another session, or the transcript was rewritten). ${FIX}`;
    if (olderCursor === null) {
      setEnded({ id, text: notInLog });
      return;
    }
    // The search loads page after page, which changes `olderCursor`: it must not be cancelled by this effect running again (only a new id or the end of the viewer ends it).
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    void loadOlderUntil(0, { signal: controller.signal, maxPages: LOCATE_MAX_PAGES, onPage: () => undefined, stopWhen: (page) => page.some((candidate) => candidate.uuid === id) }).then((result) => {
      if (result.status === 'error') {
        setEnded({ id, text: `Looking for the message ${id} of the link failed: ${result.message} ${result.hint} ${FIX}` });
      } else if (result.status === 'bound') {
        setEnded({ id, text: `The message ${id} of the link was not found in the ${LOCATE_MAX_PAGES} newest pages of the log. Use "Load older entries" at the top of the log to look further. ${FIX}` });
      } else if (result.status === 'start') {
        setEnded({ id, text: notInLog });
      }
    });
  }, [id, entry, loaded, olderCursor, loadOlderUntil]);
  useEffect(() => () => abort.current?.abort(), []);
  if (id === undefined) {
    return { phase: 'none' };
  }
  if (entry !== undefined) {
    const anchor = threadAnchorOf(entry);
    if (anchor === undefined) {
      return { phase: 'missing', text: `The message ${id} of the link is not one a thread can start from (only what you wrote and the text of the assistant). ${FIX}` };
    }
    return anchor.kind === 'ok' ? { phase: 'found', uuid: anchor.uuid, text: anchor.text } : { phase: 'missing', text: `${anchor.reason} ${FIX}` };
  }
  return ended?.id === id ? { phase: 'missing', text: ended.text } : { phase: 'searching' };
}
