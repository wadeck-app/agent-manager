import { Chip } from './Chip.js';
import { STATE_LOOK, STATE_VARIANT, STATE_ICON_NAMES } from './stateLook.js';
import type { AgentState } from '#dsl-components/logic/states.js';

/**
 * The pill of a state, as the header of the Agents page draws it: icon and word, the colour of the state (never the only signal: the icon shape and the word
 * say it too). One look for every page that names a state, so the Table says "Working" and "Needs you", not another vocabulary.
 */
export function StateChip({ state }: { state: AgentState }) {
  const look = STATE_LOOK[state];
  const iconName = STATE_ICON_NAMES[state];
  return (
    <Chip data-state-chip={state} variant={STATE_VARIANT[state]} icon={iconName}>
      {look.label}
    </Chip>
  );
}
