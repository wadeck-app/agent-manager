import { useEffect, useMemo } from 'react';
import type { LogEntry } from '../deps.js';
import { collectMyMessages } from '@/dsl-components/logic/myMessages.js';
import { publishMyMessages } from './myMessagesStore.js';

interface Input {
  sessionId: string;
  loaded: boolean;
  entries: readonly LogEntry[];
  olderCursor: string | null;
  /** The log failed before it loaded anything: said instead of an endless "loading". */
  problem: { message: string; hint: string } | undefined;
}

/**
 * The log viewer hands the messages the person sent to the marks on its scrollbar. The list is rebuilt when the entries change, not on every render.
 */
export function usePublishMyMessages({ sessionId, loaded, entries, olderCursor, problem }: Input): void {
  const messages = useMemo(() => (loaded ? collectMyMessages(entries, olderCursor !== null) : undefined), [loaded, entries, olderCursor]);
  useEffect(() => {
    if (messages !== undefined) {
      publishMyMessages(sessionId, { phase: 'ready', messages });
    } else if (!loaded && problem !== undefined) {
      publishMyMessages(sessionId, { phase: 'error', message: problem.message, hint: problem.hint });
    } else {
      publishMyMessages(sessionId, undefined);
    }
  }, [sessionId, loaded, messages, problem]);
  useEffect(() => () => publishMyMessages(sessionId, undefined), [sessionId]);
}
