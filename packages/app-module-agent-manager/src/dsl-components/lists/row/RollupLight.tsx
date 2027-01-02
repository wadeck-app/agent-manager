import { HorizontalStack, Tooltip } from '@wadeck-app/dsl-ui';
import { STATE_LABEL, type AgentState } from '#dsl-components/logic/states.js';
import { StatusColumn } from '#dsl-components/ui/marks/StatusColumn.js';
import { LightNode } from './LightNode.js';

/** Fork @upstream StateLight: The most urgent state of a group, in the same column and the same marks as the rows (a group header shows it folded or not, where it says something).
 * To merge with LightNode and HerdrLightView into one StateLight fork.
 */
export function RollupLight({ state, subject }: { state: AgentState; subject: 'folder' | 'group' }) {
  return (
    <Tooltip content={`${STATE_LABEL[state]}: the most urgent state in this ${subject}`} side="left">
      <StatusColumn>
        <HorizontalStack
          as="span"
          role="img"
          ariaLabel={STATE_LABEL[state]}
          data-rollup-light={state}
          align="items-center"
        >
          <LightNode state={state} />
        </HorizontalStack>
      </StatusColumn>
    </Tooltip>
  );
}
