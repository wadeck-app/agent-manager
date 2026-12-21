import { useEffect, useMemo } from 'react';
import type { LogEntry } from '../deps.js';
import { collectMyMessages } from '@/dsl-components/logic/myMessages.js';
import { publishMyMessages } from './myMessagesStore.js';
import { useMyMessagesVariant } from './MyMessagesContext.js';

interface Input {
  sessionId: string;
  loaded: boolean;
  entries: readonly LogEntry[];
  olderCursor: string | null;
  loadingOlder: boolean;
  loadOlder: () => void;
  /** The log failed before it loaded anything: said instead of an endless "loading". */
  problem: { message: string; hint: string } | undefined;
}

/**
 * The log viewer hands the messages the person sent to the variants of `my-messages`. With the variant `off` nothing is computed or published. The list is
 * rebuilt when the entries change, not on every render.
 */
export function usePublishMyMessages({ sessionId, loaded, entries, olderCursor, loadingOlder, loadOlder, problem }: Input): void {
  const active = useMyMessagesVariant() !== 'off';
  const messages = useMemo(() => (active && loaded ? collectMyMessages(entries, olderCursor !== null) : undefined), [active, loaded, entries, olderCursor]);
  useEffect(() => {
    if (messages !== undefined) {
      publishMyMessages(sessionId, { phase: 'ready', messages, loadingOlder, loadOlder });
    } else if (active && !loaded && problem !== undefined) {
      publishMyMessages(sessionId, { phase: 'error', message: problem.message, hint: problem.hint });
    } else {
      publishMyMessages(sessionId, undefined);
    }
  }, [sessionId, active, loaded, messages, loadingOlder, loadOlder, problem]);
  useEffect(() => () => publishMyMessages(sessionId, undefined), [sessionId]);
}
