import type { Row } from './grouping.js';

/** True when the call is the one that started the sub-agent (by its tool-use id, or by the sub-agent id the call carries). */
export function callStarted(call: { id: string; subagentId?: string | undefined }, agent: { agentId: string; toolUseId?: string | undefined }): boolean {
  return call.id === agent.toolUseId || call.subagentId === agent.agentId;
}

/** True when the row (a call, or a group of calls) holds the tool call that started the sub-agent. */
export function rowMatches(row: Row, agent: { agentId: string; toolUseId?: string | undefined }): boolean {
  if (row.type === 'group') {
    return row.calls.some((call) => callStarted(call, agent));
  }
  return row.type === 'entry' && row.entry.kind === 'tool-call' && callStarted(row.entry, agent);
}
