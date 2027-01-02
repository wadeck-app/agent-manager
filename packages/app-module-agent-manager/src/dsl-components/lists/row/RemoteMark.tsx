import { Badge } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '#dsl-components/data/types.js';

/**
 * The machine chip of a row of another machine's agent (AGENT-92): a plug icon (a warning clock when that machine did not answer the last check, so the row shows
 * the last known state). Colour is never the only signal: the accessible name and the tooltip say it in words, and the name of the row carries `<machine>/`.
 * Nothing for a local agent. `label`: the machine name as text (the detail header; a list row has no room for it).
 */
export function RemoteMark({ session, label = false }: { session: AgentRow; label?: boolean }) {
  const info = session.remote;
  if (info === undefined) {
    return null;
  }
  const peer = info.row.peer;
  const stale = info.row.stale;
  const meaning = stale ? `Agent of ${peer}. ${peer} did not answer the last check: this is its last known state.` : `Agent of ${peer}, read-only here.`;
  return (
    <Badge
      label={label ? peer : ''}
      icon={stale ? 'clock' : 'plug'}
      variant={stale ? 'warning' : 'default'}
      ariaLabel={meaning}
      title={meaning}
      data={{ 'remote-mark': peer, 'remote-stale': String(stale) }}
    />
  );
}
