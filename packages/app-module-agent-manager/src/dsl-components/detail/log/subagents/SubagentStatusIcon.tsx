import { Icon } from '@wadeck-app/dsl-ui';
import type { SubagentStatus } from './subagentModel.js';

/** The icon name of a status (the dsl-ui 512 list) and its tone: shape AND colour, a spinner is active, a check finished, a cross failed, a slashed circle idle, a question unknown. */
export const STATUS_ICON: Record<SubagentStatus, { name: string; tone: 'warning' | 'success' | 'danger' | 'muted'; spin: boolean }> = {
  active: { name: 'loader-circle', tone: 'warning', spin: true },
  finished: { name: 'circle-check', tone: 'success', spin: false },
  failed: { name: 'circle-x', tone: 'danger', spin: false },
  idle: { name: 'circle-off', tone: 'muted', spin: false },
  unknown: { name: 'circle-help', tone: 'warning', spin: false },
};

/** The status of a sub-agent as a decorative icon: the words of the status are always next to it (or in the accessible name of the row), colour is never the only signal. */
export function SubagentStatusIcon({ status }: { status: SubagentStatus }) {
  const look = STATUS_ICON[status];
  return <Icon name={look.name} tone={look.tone} spin={look.spin} />;
}
