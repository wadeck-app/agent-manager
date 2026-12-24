import type { RemoteAgentInfo, RemotePeersOk, RemoteRowDto } from '@/commons/remote.js';
import type { SessionRowDto } from '../shared.js';
import { ageLabel } from './remoteModel.js';

/*
 * The agents of the other machines as rows of the Agents lists (AGENT-92, phase 2a, T-37). The page makes them from the last peer answer; nothing local knows them:
 * no pin, no mark, no group, no seen marker, no log. They carry `remote`, which every list and the detail pane read to stay read-only.
 */

/** Why a control that would change a remote agent here is grey: one sentence, shown as the tooltip or the disabled reason. */
export const REMOTE_READ_ONLY_REASON = 'Agent of another machine: read-only here. Pin, flags, groups, seen marks, stop and hand over only work on this machine\'s agents.';

/** A remote id is `<machine>:<session id>`; a local one is a UUID, which has no colon. */
export function isRemoteId(id: string): boolean {
  return id.includes(':');
}

/** The row of the lists for one remote agent. `answeredAt` is the moment (this machine's clock) of the answer it comes from. */
function agentRow(row: RemoteRowDto, chip: RemoteAgentInfo['chip'], answeredAt: number | undefined): SessionRowDto {
  return {
    sessionId: row.key,
    displayName: row.name,
    folder: row.folder,
    // Only the last directory is known: the full path of the other machine is not sent.
    cwd: row.folder,
    pid: 0,
    harness: '',
    harnessVariant: 'default',
    status: row.status,
    alive: row.alive,
    ...(row.livenessProved ? { livenessCheck: 'proc-start' as const } : { livenessCheck: 'unknown' as const }),
    ...(row.livenessDetail === undefined ? {} : { livenessDetail: row.livenessDetail }),
    ...(row.statusUpdatedAt === undefined ? {} : { statusUpdatedAt: row.statusUpdatedAt }),
    state: row.state,
    pinned: false,
    pinOrder: -1,
    customGroupId: null,
    customGroupOrder: -1,
    flagged: false,
    unread: false,
    seen: true,
    reason: row.waitingFor ?? '',
    lastActivity: '',
    activityNote: '',
    subagentCount: 0,
    launchedBy: 'discovered',
    host: null,
    pendingPermissions: 0,
    adoptReadiness: { state: 'unknown', reasons: [] },
    remote: { row, chip, ...(answeredAt === undefined ? {} : { answeredAt }) },
  };
}

/**
 * Every agent of the last list answer, machine by machine. `receivedAt` is when this page got the answer (epoch ms): the answer of a machine is `ageMs` older than that.
 * Stale rows are kept (the machine did not answer the last check): each says so (`remote.row.stale`).
 */
export function remoteAgentRows(list: RemotePeersOk | undefined, receivedAt: number): SessionRowDto[] {
  if (list === undefined) {
    return [];
  }
  return list.peers.flatMap((peer) => {
    const answeredAt = peer.ageMs === undefined ? undefined : receivedAt - peer.ageMs;
    return peer.rows.map((row) => agentRow(row, peer.chip, answeredAt));
  });
}

/** "5 min": how old the answer the row comes from is; undefined when the machine has not answered yet (nothing to date). */
export function lastAnswerAge(session: SessionRowDto, now: number): string | undefined {
  const info = session.remote;
  if (info === undefined) {
    throw new Error('lastAnswerAge: the row is not an agent of another machine.');
  }
  return info.answeredAt === undefined ? undefined : ageLabel(Math.max(0, now - info.answeredAt));
}

/** "Last answer from mac-m2: 5 min ago", or that the machine has not answered yet. */
export function lastAnswerText(session: SessionRowDto, now: number): string {
  const age = lastAnswerAge(session, now);
  const peer = session.remote?.row.peer ?? '';
  return age === undefined ? `${peer} has not answered yet` : `Last answer from ${peer}: ${age} ago`;
}

/** The second line of a remote row: why it needs you, or that the state is the last known one. Empty when there is nothing true to say (the list never reads a remote transcript). */
export function remoteDetailLine(session: SessionRowDto): string {
  const info = session.remote;
  if (info === undefined) {
    throw new Error('remoteDetailLine: the row is not an agent of another machine.');
  }
  if (info.row.stale) {
    return `${info.row.peer} did not answer the last check: last known state`;
  }
  return session.state === 'needs-you' ? (session.reason !== '' ? session.reason : 'Waiting for you') : '';
}
