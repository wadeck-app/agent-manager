import { ThreadDialog } from '#dsl-components/detail/deps.js';
import type { AgentRow, OwnedSessionDto } from '#dsl-components/detail/deps.js';
import { ThreadLinkNote } from './ThreadLinkNote.js';
import { useThreadAnchor } from './useThreadAnchor.js';
import type { useLog } from '../useLog.js';
import type { ThreadParam } from './useThreadParam.js';

interface ThreadLinkProps {
  session: AgentRow;
  /** The state of the dialog (the viewer owns it: a row opens it, this closes it). */
  thread: ThreadParam;
  log: Pick<ReturnType<typeof useLog>, 'state' | 'loadOlderUntil'>;
  /** Absent: the rows have no Thread action, so a link cannot start one (the dialog stays closed). */
  onStarted: ((session: OwnedSessionDto) => void) | undefined;
}

/**
 * The Thread dialog of the address (?thread=<message id>): a reload or a pasted link reopens it, Cancel removes the parameter. The message comes from the log (searched in
 * the older pages when the address names an old one); while it is searched, or when there is none, a line above the log says so with its action (ThreadLinkNote).
 */
export function ThreadLink({ session, thread, log, onStarted }: ThreadLinkProps) {
  const anchor = useThreadAnchor({ id: thread.id, entries: log.state.entries, loaded: log.state.loaded, olderCursor: log.state.olderCursor, loadOlderUntil: log.loadOlderUntil });
  return (
    <>
      <ThreadLinkNote state={anchor} onClose={thread.close} />
      {anchor.phase === 'found' && onStarted !== undefined ? <ThreadDialog session={session} anchor={{ uuid: anchor.uuid, text: anchor.text }} onClose={thread.close} onStarted={onStarted} /> : null}
    </>
  );
}
