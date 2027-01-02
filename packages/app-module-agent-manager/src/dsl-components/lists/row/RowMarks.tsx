import { Icon } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '#dsl-components/data/types.js';
import { GuardrailChip } from '#dsl-components/guardrails/GuardrailChip.js';
import { HostBadge } from '#dsl-components/owned/bar/OwnedChips.js';
import { OwnedStateChip } from '#dsl-components/owned/bar/OwnedStateChip.js';
import { RemoteMark } from './RemoteMark.js';

/**
 * Small markers of a row: the host and state of an owned session (nothing for a discovered one), pinned (the sub-agent count is not a mark: the chevron of the row, where the list shows sub-agents, says it). Icons with a text alternative, never
 * glyphs. `iconOnly` (the icon-only rows of Groups and Inbox) shows the host and the state as icons: their words stay in the accessible name and the tooltip.
 */
export function RowMarks({ session, iconOnly = false }: { session: AgentRow; iconOnly?: boolean }) {
  return (
    <>
      <RemoteMark session={session} />
      <HostBadge session={session} iconOnly={iconOnly} />
      <OwnedStateChip session={session} compact iconOnly={iconOnly} />
      <GuardrailChip blocks={session.guardrailBlocks} />
      {session.flagged ? <Icon name="flag" label="Flagged" tone="warning" size="sm" /> : null}
      {session.pinned ? <Icon name="pin" label="Pinned" size="sm" /> : null}
    </>
  );
}
