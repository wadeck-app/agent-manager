import { Banner, ButtonAction, ColorPicker, FieldText, FormScope, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useId, useState } from 'react';
import { checkGroupName, type CustomGroupDto, type GroupColor } from '#dsl-components/shared.js';
import { stepGroupIds } from '#dsl-components/logic/list/customGroups.js';
import { GROUP_COLOR_OPTIONS, NO_GROUP_COLOR, pickedGroupColor } from '#dsl-components/ui/marks/groupLook.js';
import { AppDialog } from '#dsl-components/ui/popup/AppDialog.js';
import type { GroupsApi } from '../common.js';

/**
 * The actions of a group, all reachable with the keyboard: rename, color, move up or down among the groups, delete (two steps: it says what happens to the
 * agents first). Save applies the name and the color; the move buttons and the delete act at once.
 */
export function GroupDialog({ group, memberCount, groups, onClose }: { group: CustomGroupDto; memberCount: number; groups: GroupsApi; onClose: () => void }) {
  const formId = useId();
  const [name, setName] = useState(group.name);
  const [color, setColor] = useState<GroupColor | null>(group.color);
  const [confirming, setConfirming] = useState(false);
  const checked = checkGroupName(name);
  const position = groups.groups.findIndex((candidate) => candidate.id === group.id);
  const up = stepGroupIds(groups.groups, group.id, -1);
  const down = stepGroupIds(groups.groups, group.id, 1);

  const save = (): void => {
    if (!checked.ok) {
      return;
    }
    const patch: { name?: string; color?: GroupColor | null } = {};
    if (checked.name !== group.name) {
      patch.name = checked.name;
    }
    if (color !== group.color) {
      patch.color = color;
    }
    if (Object.keys(patch).length > 0) {
      groups.update(group.id, patch);
    }
    onClose();
  };

  return (
    <AppDialog
      title={`Group ${group.name}`}
      size="narrow"
      onClose={onClose}
      actions={
        <HorizontalStack justify={!confirming ? 'justify-between' : 'justify-end'} gap="gap-2" align="items-center">
          {!confirming ? <ButtonAction variant="danger-outline" icon="trash" label="Delete group" onClick={() => setConfirming(true)} /> : null}
          <HorizontalStack gap="gap-2">
            <ButtonAction variant="secondary" label="Cancel" onClick={onClose} />
            <ButtonAction variant="primary" type="submit" form={formId} label="Save" disabled={!checked.ok} />
          </HorizontalStack>
        </HorizontalStack>
      }
    >
      <FormScope
        id={formId}
        onSubmit={() => {
          save();
        }}
      >
        <VerticalStack gap="gap-4">
          <FieldText label="Name" data-autofocus="" value={name} onChange={setName} error={checked.ok ? undefined : checked.text} />

          <ColorPicker radio labels label="Color" value={color ?? NO_GROUP_COLOR} options={GROUP_COLOR_OPTIONS} onChange={(picked) => setColor(pickedGroupColor(picked))} />

          <VerticalStack gap="gap-1.5">
            <Text text={`Position: ${position + 1} of ${groups.groups.length}`} size="sm" weight="semibold" />
            <HorizontalStack gap="gap-2">
              <ButtonAction variant="secondary" size="sm" disabled={up === undefined} onClick={() => up !== undefined && groups.reorder(up)} icon="arrow-up" label="Move up" />
              <ButtonAction variant="secondary" size="sm" disabled={down === undefined} onClick={() => down !== undefined && groups.reorder(down)} icon="arrow-down" label="Move down" />
            </HorizontalStack>
          </VerticalStack>

          {confirming ? (
            <Banner variant="danger" announce="alert">
              <VerticalStack gap="gap-2">
                <Text text={memberCount === 0 ? 'Delete this empty group?' : `Delete this group? Its ${memberCount} ${memberCount === 1 ? 'agent becomes' : 'agents become'} ungrouped; no agent is stopped.`} />
                <HorizontalStack gap="gap-2">
                  <ButtonAction
                    variant="danger"
                    size="sm"
                    icon="trash"
                    label="Delete the group"
                    onClick={() => {
                      groups.remove(group.id);
                      onClose();
                    }}
                  />
                  <ButtonAction variant="secondary" size="sm" label="Keep it" onClick={() => setConfirming(false)} />
                </HorizontalStack>
              </VerticalStack>
            </Banner>
          ) : null}
        </VerticalStack>
      </FormScope>
    </AppDialog>
  );
}
