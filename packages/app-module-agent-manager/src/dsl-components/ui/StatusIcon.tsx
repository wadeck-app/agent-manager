import { Icon } from '@wadeck-app/dsl-ui';
import { STATE_LOOK, STATE_ICON_NAMES } from './stateLook.js';
import type { AgentState } from '../logic/states.js';

export interface StatusIconProps {
  state: AgentState;
  /** When the icon is the only text of the state (no label next to it) it needs a name for screen readers. */
  labelled?: boolean;
  /** The icon size, the dsl-ui one. */
  size?: 'xs' | 'sm' | 'md';
}

/** The icon of a state. Decorative unless `labelled`; the state text lives in the row label or the tooltip. */
export function StatusIcon({ state, labelled = true, size }: StatusIconProps) {
  const look = STATE_LOOK[state];
  const iconName = STATE_ICON_NAMES[state];
  const tone = look.text === 'text-hue-red' ? 'danger' : look.text === 'text-hue-blue' ? 'info' : look.text === 'text-hue-yellow' ? 'warning' : look.text === 'text-hue-orange' ? 'warning' : undefined;
  const spin = state === 'working';
  return <Icon name={iconName} size={size} label={labelled ? look.label : undefined} tone={tone} spin={spin} />;
}
