import { ButtonAction, Divider, FieldText, FormScope, HorizontalStack, Icon, ListRow, ListRowGroup, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState, useId } from 'react';
import type { AgentRow } from '#dsl-components/data/types.js';
import { checkGroupName } from '#dsl-components/shared.js';
import { AppDialog } from '#dsl-components/ui/popup/AppDialog.js';
import type { GroupsApi } from '../common.js';

/**
 * The keyboard (and pointer) alternative to dragging an agent: a list of the groups, a way out of the current one, and a field to make a new group and
 * move there at once. Choosing closes the dialog; the change shows at once in the list.
 */
export function MoveToGroupDialog({ session, groups, onClose }: { session: AgentRow; groups: GroupsApi; onClose: () => void }) {
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const current = session.customGroupId;
  const id = session.sessionId.toLowerCase();
  const formId = useId();

  const choose = (groupId: string | null): void => {
    groups.move(id, groupId, null);
    onClose();
  };
  const createAndMove = async (): Promise<void> => {
    const checked = checkGroupName(name);
    if (!checked.ok) {
      setProblem(checked.text);
      return;
    }
    setProblem('');
    setBusy(true);
    const created = await groups.create(checked.name);
    setBusy(false);
    if (created === undefined) {
      // The page shows why the server refused (a banner); the dialog stays so the name can be corrected.
      setProblem('The group was not created: see the message at the top of the page.');
      return;
    }
    choose(created.id);
  };

  // One list of options: the groups, then "Ungrouped" as the last one, all the same row. The chosen one (where the agent is now) is the selected row with a check in the
  // first column; the other rows keep the room of that column, so the names line up. Picking the row the agent is already in closes the dialog and moves nothing.
  const options: { key: string; groupId: string | null; name: string }[] = [
    ...groups.groups.map((group) => ({ key: group.id, groupId: group.id, name: group.name })),
    { key: 'ungrouped', groupId: null, name: 'Ungrouped' },
  ];

  return (
    <AppDialog title={`Move ${session.displayName} to a group`} size="narrow" onClose={onClose}>
      <VerticalStack gap="gap-4">
        <ListRowGroup ariaLabel="Groups">
          {options.map((option) => {
            const here = option.groupId === current;
            return (
              <ListRow key={option.key} selected={here} current={here} autoFocus={here} onClick={() => (here ? onClose() : choose(option.groupId))}>
                <Icon name="check" size="md" invisible={!here} />
                <Text text={option.name} truncate />
              </ListRow>
            );
          })}
        </ListRowGroup>
        <Divider />
        <FormScope id={formId} onSubmit={() => void createAndMove()}>
          <VerticalStack gap="gap-1.5">
            {/* The base field and the base button share one height (38 px); items-end puts the button on the bottom of the input, whose label is above it, and the row wraps whole on a narrow screen. */}
            <HorizontalStack gap="gap-2" align="items-end" wrap>
              <FieldText label="New group" value={name} onChange={setName} width="md" maxLength={80} placeholder="Name of the group" />
              <ButtonAction variant="primary" type="submit" form={formId} loading={busy} label="Create and move" />
            </HorizontalStack>
            {problem !== '' ? (
              <Text text={problem} live="assertive" tone="danger" size="sm" />
            ) : null}
          </VerticalStack>
        </FormScope>
      </VerticalStack>
    </AppDialog>
  );
}
