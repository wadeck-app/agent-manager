import { ButtonAction, FieldText, RadioGroup } from '@wadeck-app/dsl-ui';
import { Settings2 } from 'lucide-react';
import { useState } from 'react';
import { checkGroupName, GROUP_SORTS, type CustomGroupDto } from '../shared.js';
import { SORT_LABEL } from '../logic/customMode.js';
import { FloatingPanel } from '../ui/FloatingPanel.js';
import type { GroupsApi } from './common.js';
import { GroupSwatches } from './GroupSwatches.js';
import { GroupConfigPanelContent } from '../../dsl-forks/GroupConfigPanelContent.js';

/**
 * The settings of one group of the Custom mode (the folder-cog button of its header): rename, the order of its agents, the header color and the body color.
 * Every choice applies at once, like the Herdr popover; the name applies with Enter or the Rename button. The dialog of the group (position, delete) is one
 * button away.
 */
export function GroupConfigPanel({ group, anchor, groups, onClose, onMore }: { group: CustomGroupDto; anchor: { x: number; y: number }; groups: GroupsApi; onClose: () => void; onMore: () => void }) {
  const [name, setName] = useState(group.name);
  const checked = checkGroupName(name);
  const rename = (): void => {
    if (checked.ok && checked.name !== group.name) {
      groups.update(group.id, { name: checked.name });
    }
  };
  return (
    <FloatingPanel x={anchor.x} y={anchor.y} width={280} label={`Settings of the group ${group.name}`} onClose={onClose}>
      <GroupConfigPanelContent
        onSubmit={(event) => {
          event.preventDefault();
          rename();
        }}
        nameRowChildren={
          <>
            <FieldText label="Name" data-autofocus="" value={name} onChange={setName} error={checked.ok ? undefined : checked.text} />
            <ButtonAction variant="secondary" size="sm" type="submit" label="Rename" disabled={!checked.ok || (checked.ok && checked.name === group.name)} />
          </>
        }
      >
        <RadioGroup
          label="Order of the agents"
          value={group.sort}
          onChange={(value) => {
            const sort = GROUP_SORTS.find((candidate) => candidate === value);
            if (sort !== undefined) {
              groups.update(group.id, { sort });
            }
          }}
          options={GROUP_SORTS.map((sort) => ({ value: sort, label: SORT_LABEL[sort] }))}
        />
        <GroupSwatches label="Header color" value={group.color} onPick={(color) => groups.update(group.id, { color })} />
        <GroupSwatches label="Body color" value={group.bodyColor} onPick={(bodyColor) => groups.update(group.id, { bodyColor })} />
        <ButtonAction variant="secondary" size="sm" icon={<Settings2 aria-hidden="true" className="h-3.5 w-3.5" />} label="Position, delete..." onClick={onMore} />
      </GroupConfigPanelContent>
    </FloatingPanel>
  );
}
