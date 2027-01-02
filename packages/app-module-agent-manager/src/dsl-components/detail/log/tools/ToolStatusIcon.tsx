import { Icon, Tooltip } from '@wadeck-app/dsl-ui';
import type { ToolCall } from '../rows/grouping.js';

/** The icon of a tool call status, with the words as tooltip and accessible name. */
export function ToolStatusIcon({ call }: { call: ToolCall }) {
  const look = {
    running: { name: 'loader-circle', tone: 'warning' as const, label: 'Running', spin: true },
    ok: { name: 'check', tone: 'success' as const, label: 'Finished', spin: false },
    error: { name: 'circle-x', tone: 'danger' as const, label: call.denialKind === undefined ? 'Failed' : `Failed (${call.denialKind})`, spin: false },
    unknown: { name: 'circle-help', tone: 'muted' as const, label: 'No result was seen for this call', spin: false },
  }[call.status];
  return (
    <Tooltip content={look.label} describe={false}>
      <Icon name={look.name} tone={look.tone} label={look.label} spin={look.spin} />
    </Tooltip>
  );
}
