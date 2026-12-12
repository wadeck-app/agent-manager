import { ButtonAction, FieldText, HorizontalStack, ListRow, ListRowGroup, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import type { AgentRow } from '../data/types.js';
import { checkGroupName } from '../shared.js';
import { AppDialog } from '../ui/AppDialog.js';
import type { GroupsApi } from './common.js';
import { GroupDot } from './GroupDot.js';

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

  let autofocusGiven = false;
  const autofocus = (disabled: boolean): { 'data-autofocus'?: string } => {
    if (disabled || autofocusGiven) {
      return {};
    }
    autofocusGiven = true;
    return { 'data-autofocus': '' };
  };

  return (
    <AppDialog title={`Move ${session.displayName} to a group`} size="narrow" onClose={onClose}>
      <VerticalStack gap="gap-2">
        <ListRowGroup ariaLabel="Groups">
          {groups.groups.map((group) => {
            const here = group.id === current;
            return (
              <ListRow key={group.id} current={here} disabled={here} onClick={() => choose(group.id)} {...autofocus(here)}>
                <GroupDot color={group.color} />
                <Text text={group.name} truncate />
                {here ? (
                  <>
                    <Text text="Current group" tone="muted" size="xs" />
                  </>
                ) : null}
              </ListRow>
            );
          })}
          <ListRow disabled={current === null} onClick={() => choose(null)} {...autofocus(current === null)}>
            <Text text={current === null ? 'Ungrouped (current)' : 'Ungrouped: take it out of its group'} truncate />
          </ListRow>
        </ListRowGroup>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void createAndMove();
          }}
        >
          <VerticalStack gap="gap-1.5" paddingY="sm">
            {/* The base field and the base button share one height (38 px); items-end puts the button on the bottom of the input, whose label is above it, and the row wraps whole on a narrow screen. */}
            <HorizontalStack gap="gap-2" align="items-end" wrap>
              <FieldText label="New group" value={name} onChange={setName} width="md" maxLength={80} placeholder="Name of the group" />
              <ButtonAction variant="primary" type="submit" loading={busy} label="Create and move" />
            </HorizontalStack>
            {problem !== '' ? (
              <Text text={problem} live="assertive" tone="danger" size="sm" />
            ) : null}
          </VerticalStack>
        </form>
      </VerticalStack>
    </AppDialog>
  );
}
