import { useEffect, useMemo } from 'react';
import type { LogEntry } from '../deps.js';
import type { Row } from '../log/rows/grouping.js';
import { collectLogMarks } from '#dsl-components/logic/log/logMarks.js';
import { collectMyMessages } from '#dsl-components/logic/log/myMessages.js';
import { publishMyMessages } from './myMessagesStore.js';

interface Input {
  sessionId: string;
  loaded: boolean;
  entries: readonly LogEntry[];
  /** The rows the log draws (after the filters and the grouping): the marks carry their keys. */
  rows: readonly Row[];
  olderCursor: string | null;
  /** The log failed before it loaded anything: said instead of an endless "loading". */
  problem: { message: string; hint: string } | undefined;
}

/**
 * The log viewer hands the messages the person sent (F2) and the marks of its rows to the marks on its scrollbar. The list is rebuilt when the entries change, not on every render.
 */
export function usePublishMyMessages({ sessionId, loaded, entries, rows, olderCursor, problem }: Input): void {
  const messages = useMemo(() => (loaded ? collectMyMessages(entries, olderCursor !== null) : undefined), [loaded, entries, olderCursor]);
  const marks = useMemo(() => collectLogMarks(rows), [rows]);
  useEffect(() => {
    if (messages !== undefined) {
      publishMyMessages(sessionId, { phase: 'ready', messages, marks });
    } else if (!loaded && problem !== undefined) {
      publishMyMessages(sessionId, { phase: 'error', message: problem.message, hint: problem.hint });
    } else {
      publishMyMessages(sessionId, undefined);
    }
  }, [sessionId, loaded, messages, marks, problem]);
  useEffect(() => () => publishMyMessages(sessionId, undefined), [sessionId]);
}
