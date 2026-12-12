import { Banner, ButtonAction, FieldText, HorizontalStack, Icon, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useId, useState } from 'react';
import { checkGroupName, GROUP_COLORS, type CustomGroupDto, type GroupColor } from '../shared.js';
import { stepGroupIds } from '../logic/customGroups.js';
import { GROUP_LOOK } from '../ui/groupLook.js';
import { AppDialog } from '../ui/AppDialog.js';
import type { GroupsApi } from './common.js';
import { RowButton } from '../ui/RowButton.js';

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
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <VerticalStack gap="gap-4">
          <FieldText label="Name" data-autofocus="" value={name} onChange={setName} error={checked.ok ? undefined : checked.text} />

          <VerticalStack gap="gap-1.5">
            <Text text="Color" size="sm" weight="semibold" />
            <HorizontalStack wrap gap="gap-1.5" role="group" ariaLabel="Color">
              {([null, ...GROUP_COLORS] as (GroupColor | null)[]).map((option) => {
                const look = GROUP_LOOK[option ?? 'none'];
                const selected = option === color;
                return (
                  <RowButton key={option ?? 'none'} type="button" role="radio" aria-checked={selected} onClick={() => setColor(option)} className={`inline-flex h-am-hit items-center gap-1.5 rounded border px-2 text-sm text-content ${selected ? 'border-primary bg-primary-light' : 'border-border hover:bg-muted-bg'}`}>
                    <span aria-hidden="true" className={`inline-block h-am-dot w-am-dot rounded-full ${look.dot}`} />
                    {look.label}
                    {selected ? <Icon name="check" size="sm" invisible={false} aria-hidden="true" /> : null}
                  </RowButton>
                );
              })}
            </HorizontalStack>
          </VerticalStack>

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
      </form>
    </AppDialog>
  );
}
