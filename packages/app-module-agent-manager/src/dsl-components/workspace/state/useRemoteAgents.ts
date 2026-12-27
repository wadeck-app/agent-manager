import { useMemo } from 'react';
import type { FeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { agentId } from '#dsl-components/logic/states.js';
import type { ModeId, SessionRowDto } from '#dsl-components/shared.js';
import { remoteAgentRows } from '#dsl-components/remote/remoteRows.js';
import { useRemotePeers } from '#dsl-components/remote/useRemotePeers.js';

/**
 * The agents of the other machines for the Agents page (AGENT-92): ONE poll feeds the lists and the "Other machines" panel. Their rows are read-only and never enter the local rows,
 * the selection or any write. `listRows`: what the lists draw (the Custom mode arranges this machine's agents in the user's groups, so it holds no remote row: they stay in the panel).
 * `find`: the open agent, local or remote (a remote id has a colon).
 */
export function useRemoteAgents(feed: FeedActions, rows: readonly SessionRowDto[], mode: ModeId, selectedId: string | undefined) {
  const remote = useRemotePeers(feed);
  const remoteRows = useMemo(() => remoteAgentRows(remote.list, remote.receivedAt), [remote.list, remote.receivedAt]);
  const listRows = useMemo(() => (mode === 'custom' ? [...rows] : [...rows, ...remoteRows]), [mode, rows, remoteRows]);
  const selected = useMemo(() => [...rows, ...remoteRows].find((session) => agentId(session) === selectedId), [rows, remoteRows, selectedId]);
  return { remote, listRows, selected };
}
