import type { AgentRow } from '#dsl-components/detail/deps.js';

export const NO_MESSAGES_YET = 'No messages yet. Type a first message below to start.';
export const WORKING_ON_FIRST = 'Working on the first message. The log fills in as Claude Code writes it.';

/** The prefix of the server note when the transcript file does not exist (logRoute.ts: emptyLog). */
const NO_TRANSCRIPT_PREFIX = 'No transcript yet';

/**
 * What the empty log says. A live Web session (stream-json child owned by the daemon) that has no transcript file is a session that was just launched:
 * Claude Code writes the file with the first message, so nothing is wrong and nothing was deleted (the retention text would be a false alarm). Every other
 * session keeps the server note (an ended or discovered session without a file may really have been deleted). No signal says "launched N seconds ago":
 * the rule is owned + live + no file, the least wrong one (a transcript removed under a live child is not distinguishable here).
 */
export function emptyLogText(session: AgentRow, note: string): string {
  if (note === '') {
    return 'The transcript has no entry yet.';
  }
  const live = session.ownedId !== undefined && session.host === 'stream-json';
  if (live && note.startsWith(NO_TRANSCRIPT_PREFIX)) {
    if (session.ownedState === 'idle') {
      return NO_MESSAGES_YET;
    }
    if (session.ownedState === 'running' || session.ownedState === 'requires_action') {
      return WORKING_ON_FIRST;
    }
  }
  return note;
}
