import type { ChipVariant } from './Chip.js';
import { STATE_EDGE } from '#commons/groupHeaderLook.js';
import { STATE_LABEL, type AgentState, type GroupId } from '#dsl-components/logic/states.js';

/**
 * How a state looks. Colour only through the semantic tokens of dsl-ui (hue tokens where the colour is the meaning); the shape differs per state too
 * (herdr's `status_indicators = "symbols"` idea: colour is never the only signal). Tailwind classes are written in full: a class built at run time
 * generates no CSS rule.
 */
export interface StateLook {
  label: string;
  /** Icon colour, also the colour of a group heading. */
  text: string;
  /** Background of a pill or a badge of this state. */
  bg: string;
  /** Border colour of the left edge of a state group (the Groups mode). */
  edge: string;
}

export const STATE_LOOK: Record<AgentState, StateLook> = {
  'needs-you': { label: STATE_LABEL['needs-you'], text: 'text-hue-red', bg: 'bg-hue-red-bg', edge: STATE_EDGE['needs-you'] },
  done: { label: STATE_LABEL.done, text: 'text-hue-blue', bg: 'bg-hue-blue-bg', edge: STATE_EDGE.done },
  working: { label: STATE_LABEL.working, text: 'text-hue-yellow', bg: 'bg-hue-yellow-bg', edge: STATE_EDGE.working },
  idle: { label: STATE_LABEL.idle, text: 'text-muted-tint', bg: 'bg-muted-bg', edge: STATE_EDGE.idle },
  other: { label: STATE_LABEL.other, text: 'text-hue-orange', bg: 'bg-hue-orange-bg', edge: STATE_EDGE.other },
  ended: { label: STATE_LABEL.ended, text: 'text-muted-tint', bg: 'bg-muted-bg', edge: STATE_EDGE.ended },
};

/** Icon names for each state, mapped to dsl-ui's icon vocabulary. */
export const STATE_ICON_NAMES: Record<AgentState, string> = {
  'needs-you': 'circle-alert',
  done: 'circle-dot',
  working: 'loader-circle',
  idle: 'circle-dot',
  other: 'circle-help',
  ended: 'circle-off',
};

/** The chip variant of each state: the shared chip has five looks, so the two warm states (working, other) share the warning one (the icon and the word differ). */
export const STATE_VARIANT: Record<AgentState, ChipVariant> = { 'needs-you': 'danger', done: 'info', working: 'warning', idle: 'neutral', other: 'warning', ended: 'neutral' };

/** The heading colour of a group: the state colour, neutral for Pinned. */
export function groupText(id: GroupId): string {
  return id === 'pinned' ? 'text-muted' : STATE_LOOK[id].text;
}
