import { HorizontalStack, Text, Tooltip } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '#dsl-components/data/types.js';
import { herdrLight } from '#dsl-components/logic/list/herdrRow.js';
import { STATE_MEANING } from '#dsl-components/logic/states.js';
import { StatusColumn } from '#dsl-components/ui/marks/StatusColumn.js';
import { LightNode } from './LightNode.js';

/**
 * Fork @upstream StateLight: The state light on the right of a Herdr row, in the fixed 28 px column of the page (ui/marks/StatusColumn.tsx): every light is centred in the column, so the
 * lights of all the rows and the icons of the group headers sit on one vertical axis. Every state is an icon, so the column never widens.
 * To merge with LightNode and RollupLight into one StateLight fork.
 */
export function HerdrLightView({ session }: { session: AgentRow }) {
  const light = herdrLight(session.state);
  return (
    <Tooltip content={STATE_MEANING[session.state]} side="left">
      <StatusColumn>
        <HorizontalStack align="items-center" data-herdr-light={light.kind}>
          {/* Needs you is the compact red "!" box, named in words for assistive technology (the visible pill of the row was removed so that the names keep the room). */}
          <LightNode state={session.state} />
          <Text text={light.label} visuallyHidden />
        </HorizontalStack>
      </StatusColumn>
    </Tooltip>
  );
}
