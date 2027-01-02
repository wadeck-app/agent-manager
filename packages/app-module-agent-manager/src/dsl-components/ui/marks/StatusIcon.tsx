import { Icon } from '@wadeck-app/dsl-ui';
import { STATE_LOOK, STATE_ICON_NAMES } from './stateLook.js';
import type { AgentState } from '#dsl-components/logic/states.js';

export interface StatusIconProps {
  state: AgentState;
  /** When the icon is the only text of the state (no label next to it) it needs a name for screen readers. */
  labelled?: boolean;
  /** The icon size, the dsl-ui one. */
  size?: 'xs' | 'sm' | 'md';
}

/** The dsl-ui tone of each state icon (idle and ended keep the default one). */
const STATE_TONE: Record<AgentState, 'danger' | 'info' | 'warning' | undefined> = { 'needs-you': 'danger', done: 'info', working: 'warning', other: 'warning', idle: undefined, ended: undefined };

/** The icon of a state. Decorative unless `labelled`; the state text lives in the row label or the tooltip. */
export function StatusIcon({ state, labelled = true, size }: StatusIconProps) {
  const look = STATE_LOOK[state];
  const iconName = STATE_ICON_NAMES[state];
  const tone = STATE_TONE[state];
  const spin = state === 'working';
  return <Icon name={iconName} size={size} label={labelled ? look.label : undefined} tone={tone} spin={spin} />;
}
