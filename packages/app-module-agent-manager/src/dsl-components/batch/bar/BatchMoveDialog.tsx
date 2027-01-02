import { Icon, ListRow, ListRowGroup, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '#dsl-components/data/types.js';
import { agentId } from '#dsl-components/logic/states.js';
import type { GroupsApi } from '#dsl-components/lists/common.js';
import { GroupDot } from '#dsl-components/lists/custom/GroupDot.js';
import { AppDialog } from '#dsl-components/ui/popup/AppDialog.js';

/**
 * Moves every selected session into one custom group (or out of its group). The page's own move is called once per session: each one shows at once and a
 * refusal of the server is said in the banner of the page, like a move by drag and drop. Not PIN-gated, like the single move (threat-model T-16).
 */
export function BatchMoveDialog({ rows, groups, onClose, onMoved }: { rows: readonly AgentRow[]; groups: GroupsApi; onClose: () => void; onMoved: () => void }) {
  const choose = (groupId: string | null): void => {
    for (const row of rows) {
      groups.move(agentId(row), groupId, null);
    }
    onMoved();
    onClose();
  };
  const sessions = rows.length === 1 ? '1 selected session' : `${rows.length} selected sessions`;
  return (
    <AppDialog title={`Move ${sessions} to a group`} size="narrow" onClose={onClose}>
      <VerticalStack gap="gap-2">
        {groups.groups.length === 0 ? <Text text="There is no group yet: create one with New group in the toolbar, then move the selection." size="sm" tone="muted" /> : null}
        <ListRowGroup ariaLabel="Groups">
          {groups.groups.map((group, index) => (
            <ListRow key={group.id} onClick={() => choose(group.id)} autoFocus={index === 0}>
              <GroupDot color={group.color} />
              <Text text={group.name} truncate />
            </ListRow>
          ))}
          <ListRow onClick={() => choose(null)} autoFocus={groups.groups.length === 0}>
            <Icon name="folder" tone="muted" />
            <Text text="Ungrouped: take them out of their group" />
          </ListRow>
        </ListRowGroup>
      </VerticalStack>
    </AppDialog>
  );
}
