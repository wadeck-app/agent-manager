import { HorizontalStack, Icon, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import type { KeyboardEvent, ReactNode } from 'react';
import type { AgentRow } from '../data/types.js';
import type { GroupSection } from '../logic/customGroups.js';
import { GROUP_LOOK } from '../ui/groupLook.js';
import { GroupHeaderName, groupHeaderBox } from '../ui/groupHeaderLook.js';
import { StatusColumn } from '../ui/StatusColumn.js';
import { useUiVariant } from '../ui/UiVariants.js';
import { DropBar } from '@/dsl-forks/DropBar.js';
import { RollupLight } from './RollupLight.js';
import { GroupDot } from './GroupDot.js';
import { GroupSelectBox } from './GroupSelectBox.js';
import type { GroupDnd } from './useGroupDnd.js';
import { toggleKey } from './useGroupKeys.js';
import { RowIconButton } from './RowIconButton.js';
import { CustomGroupSectionFork } from '@/dsl-forks/CustomGroupSectionFork.js';

export interface CustomGroupSectionProps {
  section: GroupSection;
  open: boolean;
  /** Holds the tab stop of the list (nothing else is focusable: every group is empty or closed and so is every folder). */
  tabbable: boolean;
  dnd: GroupDnd;
  onToggle: (open: boolean) => void;
  onEdit: () => void;
  renderRow: (session: AgentRow) => ReactNode;
}

/**
 * One custom group of the Tree: a header (open or close, drag to reorder the groups, edit) and its agents. An empty group says what to do. Enter and Space
 * toggle, ArrowRight and ArrowLeft open and close, E edits, Alt+Up and Alt+Down move the group (handled by the list).
 */
export function CustomGroupSection({ section, open, tabbable, dnd, onToggle, onEdit, renderRow }: CustomGroupSectionProps) {
  const { group, sessions, rollup } = section;
  const headerStyle = useUiVariant('groupHeader');
  const look = GROUP_LOOK[group.color ?? 'none'];
  const chevronName = open ? 'chevron-down' : 'chevron-right';
  const edge = dnd.over?.kind === 'header' && dnd.over.id === group.id ? (dnd.over.after ? 'after' : 'before') : undefined;
  const into = dnd.over?.kind === 'section' && dnd.over.id === group.id;
  const dragged = dnd.dragging?.kind === 'group' && dnd.dragging.id === group.id;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    // The keys of a button or field inside the header are theirs.
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (toggleKey(event, open, onToggle)) {
      return;
    }
    if (event.key === 'e') {
      event.preventDefault();
      onEdit();
    }
  };

  const headerContent = (
    <HorizontalStack gap="gap-1.5" align="items-center">
      <DropBar edge={edge} />
      {/* Selection mode only: the first item of the header, at the x of the boxes of the rows. */}
      <GroupSelectBox ids={sessions.map((session) => session.sessionId.toLowerCase())} name={group.name} />
      <Icon name={chevronName} size="sm" />
      <GroupDot color={group.color} />
      <GroupHeaderName variant={headerStyle} text={group.name} textClass={look.text} />
      <Text text={sessions.length.toString()} />
      <HorizontalStack gap="gap-1" align="items-center" justify="justify-end" as="span">
        <StatusColumn>
          <Tooltip content="Edit the group: name, color, order, delete (E)" side="left">
            <RowIconButton label={`Edit the group ${group.name}`} onClick={() => onEdit()} icon={<Icon name="pencil" />} />
          </Tooltip>
        </StatusColumn>
        {rollup !== undefined ? (
          <RollupLight state={rollup} subject="group" />
        ) : null}
      </HorizontalStack>
    </HorizontalStack>
  );

  const bodyContent = sessions.length === 0
    ? <Text text="Empty group. Drag an agent here, or press M on an agent and choose this group." tone="muted" size="xs" />
    : sessions.map((session) => renderRow(session));

  return (
    <CustomGroupSectionFork
      groupId={group.id}
      groupName={group.name}
      tabbable={tabbable}
      into={into}
      open={open}
      headerClassName={groupHeaderBox(headerStyle, look.edge)}
      headerContent={headerContent}
      bodyContent={bodyContent}
      hasEmptyState={sessions.length === 0}
      onKeyDown={onKeyDown}
      onHeaderClick={() => onToggle(!open)}
      dndSectionProps={dnd.section(group)}
      dndHeaderProps={dnd.header(group)}
      dndEmptyProps={dnd.section(group)}
    />
  );
}
