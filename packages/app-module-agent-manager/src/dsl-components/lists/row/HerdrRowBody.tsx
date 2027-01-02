import { HorizontalStack, Icon, IconButton, Text } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '#dsl-components/data/types.js';
import { ROW_END_GAP } from '#commons/herdrRowClasses.js';
import { detailLine } from '../common.js';
import { Highlight } from './Highlight.js';
import { RowTip } from './RowTip.js';
import { HerdrLightView } from './HerdrLightView.js';
import { HerdrProgramIcon } from './HerdrProgramIcon.js';
import { RemoteMark } from './RemoteMark.js';
import { REMOTE_READ_ONLY_REASON } from '#dsl-components/remote/remoteRows.js';
import { GuardrailChip } from '#dsl-components/guardrails/GuardrailChip.js';
import { TimeInState } from './TimeInState.js';
import { RowIconButton } from '../rowactions/RowIconButton.js';
import { RowMenuButton } from '../rowactions/RowMenuButton.js';
import { InlineSecondary } from './RowSecondary.js';
import { isQuietRow } from '#dsl-components/logic/list/rowLook.js';
import { useRowLook } from './RowLookContext.js';

/** Fork @upstream none: The product's Herdr row geometry. ListRow slots do not cover chevron slot, marks, and fixed columns.
 * Composed from @wadeck-app/dsl-ui components, keeps the custom layout logic.
 */

export interface HerdrRowBodyProps {
  session: AgentRow;
  /** The row sits under the header of its own folder: the folder text would repeat the header, so it is not written. */
  hideFolder?: boolean;
  /** The open row: its name is semibold and never grey (the Herdr WAgents mod). */
  selected?: boolean;
  now: number;
  terms: readonly string[] | undefined;
  /** The list shows sub-agents under its agents (view option): the chevron slot is reserved on every row. False: no slot on any row. */
  showSlot: boolean;
  /** The sub-agents of the row: open or closed; undefined when it has none (or when the list does not show them). */
  subagents: { open: boolean; toggle: () => void } | undefined;
  /** Opens the menu of the row (move, flag, unread, pin, seen): the always visible "..." button; undefined when the list has no action to offer (no button). */
  onMenu?: (anchor: { x: number; y: number }) => void;
}

/**
 * The content of an agent row in the Herdr look: program icon, bold name, the folder (colour and gap, lists/RowSecondary.tsx), the marks
 * (host, pin, sub-agents) then the age and the state light on the right. 31 px high, one line, like the Herdr panel. The row click and keyboard are the Tree's.
 */
export function HerdrRowBody({ session, hideFolder = false, selected = false, now, terms, showSlot, subagents, onMenu }: HerdrRowBodyProps) {
  const showFolder = !hideFolder && session.folder !== session.displayName;
  // The row look (logic/list/rowLook.ts): a plain name for every agent by default; the Herdr look (a bold open name, a grey quiet one) is the settings boldActive and dimIdle.
  const look = useRowLook();
  // A bold name is wider than the same name in the regular weight (measured: 139.4 px against 133.5 px for "agent-manager-owner"), and the open row would cut a name
  // that fits when it is not open (QA3 R17): the box of the name takes the 6 px back from the gap on its right (the gap is 9 px), so the weight changes no word on the row.
  // It is the wrapper that grows: the line inside clips at its parent, a margin on the name itself could not widen it.
  return (
    <HorizontalStack gap={ROW_END_GAP} align="items-center">
      {/* The slot is on every row of a list that shows sub-agents, with or without any: the state icon and the name start at the same x on every row. A list that does not show them has no slot on any row. It is 20 px wide (the 28 px button overflows it evenly) so that the name keeps the room. */}
      {showSlot && subagents !== undefined ? (
        <RowIconButton
          label={subagents.open ? `Hide the ${session.subagentCount} sub-agents` : `Show the ${session.subagentCount} sub-agents`}
          onClick={() => subagents.toggle()}
          icon={subagents.open ? 'chevron-down' : 'chevron-right'}
        />
      ) : null}
      <HerdrProgramIcon session={session} />
      {/* The name comes first: it takes what it needs up to the whole box. The folder wraps out of the one-line clipped box (never squeezes the name) when less than its minimum is left. */}
      <RowTip session={session} line={detailLine(session)} fill>
        <HorizontalStack gap="gap-2" align="items-center" oneLine>
          <Text
            text=""
            truncate
            weight={selected && look.boldActive ? 'bold' : 'medium'}
            tone={isQuietRow(session, selected) && look.dimIdle ? 'muted' : 'default'}
          >
            <Highlight text={session.displayName} terms={terms} />
          </Text>
          {showFolder ? (
            <InlineSecondary textClass="text-[13px]">
              <Highlight text={session.folder} terms={terms} />
            </InlineSecondary>
          ) : null}
        </HorizontalStack>
      </RowTip>
      <RemoteMark session={session} />
      {session.flagged ? <Icon name="flag" size="sm" label="Flagged" tone="warning" /> : null}
      {/* Only what the row cannot say otherwise: the host is in the tooltip of the program icon, the waiting state is the light (the red "!" of Needs you has no pill with words here: the names keep that room, D2026-11-26k). */}
      <GuardrailChip blocks={session.guardrailBlocks} />
      {session.pinned ? <Icon name="pin" size="sm" label="Pinned" tone="muted" /> : null}
      <TimeInState session={session} now={now} />
      {/* After the age, so that the buttons of the rows sit on one vertical line (the light column is fixed). The menu button is always there (no hover reveal: touch and keyboard users never see a hover): one low emphasis "..." that holds every action of the row. */}
      {onMenu === undefined ? null : <RowMenuButton name={session.displayName} onMenu={onMenu} {...(session.remote === undefined ? {} : { readOnlyReason: REMOTE_READ_ONLY_REASON })} />}
      <HerdrLightView session={session} />
    </HorizontalStack>
  );
}
