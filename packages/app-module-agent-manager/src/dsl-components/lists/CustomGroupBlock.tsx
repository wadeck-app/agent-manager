import { HorizontalStack, IconButton, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';
import type { AgentRow } from '../data/types.js';
import { UNGROUPED_ID, type CustomSection } from '../logic/customMode.js';
import { BODY_LOOK, GROUP_LOOK } from '../ui/groupLook.js';
import { GroupHeaderName, groupHeaderBox } from '../ui/groupHeaderLook.js';
import { StatusColumn } from '../ui/StatusColumn.js';
import { useUiVariant } from '../ui/UiVariants.js';
import { DropBar } from '../../dsl-forks/DropBar.js';
import { RollupLight } from './RollupLight.js';
import { GroupSelectBox } from './GroupSelectBox.js';
import type { CustomDnd } from './useCustomDnd.js';
import { toggleKey } from './useGroupKeys.js';
import { FoldableGroup } from '../../dsl-forks/FoldableGroup.js';

export interface CustomGroupBlockProps {
  section: CustomSection;
  open: boolean;
  /** Holds the tab stop of the list (nothing else is focusable). */
  tabbable: boolean;
  dnd: CustomDnd;
  onToggle: (open: boolean) => void;
  /** Opens the settings of the group at this point (the folder-cog button, the E key, a right-click on the header); absent for the Ungrouped bucket. */
  onConfig: ((anchor: { x: number; y: number }) => void) | undefined;
  renderRow: (session: AgentRow) => ReactNode;
}

/**
 * One block of the Custom list: a quiet header (fold chevron, name, count, and when folded the most urgent state of its agents, folder-cog button) then its
 * agents and a strip under the last one that is the "bottom of the group" drop target. Enter and Space fold, ArrowRight and ArrowLeft open and close, E opens
 * the settings, Alt+Up and Alt+Down move the group (handled by the list). The Ungrouped bucket is the same without the settings and the move.
 */
export function CustomGroupBlock({ section, open, tabbable, dnd, onToggle, onConfig, renderRow }: CustomGroupBlockProps) {
  const { group, sessions, rollup } = section;
  const name = group?.name ?? 'Ungrouped';
  const look = GROUP_LOOK[group?.color ?? 'none'];
  const headerStyle = useUiVariant('groupHeader');
  const groupId = group?.id ?? null;
  // The whole body of the group (the rows, the strip under the last one) wears the body color, not only the rows without a state tint of their own.
  const bodyColor = group?.bodyColor == null ? '' : BODY_LOOK[group.bodyColor];
  const chevronIcon = open ? 'chevron-down' : 'chevron-right';
  const overHeader = dnd.over?.target.kind === 'header' && dnd.over.target.groupId === groupId;
  const overEnd = dnd.over?.target.kind === 'end' && dnd.over.target.groupId === groupId;
  const dragged = dnd.dragging?.kind === 'group' && dnd.dragging.id === groupId;
  // A group dropped on this header takes its place: the bar sits on the side it will land.
  const edge = overHeader && dnd.dragging?.kind === 'group' ? 'before' : undefined;

  // Build header content
  const headerContent = (
    <>
      <DropBar edge={edge} />
      {/* Selection mode only: the first item of the header, at the x of the boxes of the rows. */}
      <GroupSelectBox ids={sessions.map((session) => session.sessionId.toLowerCase())} name={name} />
      <GroupHeaderName variant={headerStyle} text={name} textClass={group?.color === null || group === null ? 'text-muted' : look.text} />
      <Text text={sessions.length.toString()} tone="muted" size="xs" />
      <HorizontalStack
        as="span"
        justify="justify-end"
        gap="gap-1"
        align="items-center"
      >
        {/* Folded: the most urgent state inside, so a closed group still says when something needs you. It has a column of its own, left of the settings column. */}
        {!open && rollup !== undefined ? (
          <RollupLight state={rollup} subject="group" />
        ) : null}
        {onConfig !== undefined ? (
          <StatusColumn>
            <Tooltip content="Group settings: name, order, colors (E)" side="left">
              <IconButton
                aria-label={`Settings of the group ${name}`}
                aria-haspopup="dialog"
                tooltip={false}
                size="icon-sm"
                variant="ghost"
                icon="folder-cog"
                data-row-icon-button=""
                tabIndex={-1}
                onClick={(event) => {
                  event.stopPropagation();
                  const box = (event.target as HTMLButtonElement).getBoundingClientRect();
                  onConfig({ x: box.right - 280, y: box.bottom + 2 });
                }}
              />
            </Tooltip>
          </StatusColumn>
        ) : (
          <StatusColumn>{null}</StatusColumn>
        )}
      </HorizontalStack>
    </>
  );

  // Build body content
  const bodyContent = (
    <>
      {sessions.length === 0 ? (
        <Text text={section.id === UNGROUPED_ID ? 'Every agent is in a group.' : 'Empty. Drag an agent here, or press M on an agent.'} size="xs" tone="muted" block />
      ) : (
        sessions.map((session) => renderRow(session))
      )}
    </>
  );

  return (
    <VerticalStack
      as="div"
      paddingBottom="sm"
    >
      <FoldableGroup
        groupId={groupId}
        name={name}
        expanded={open}
        tabbable={tabbable}
        chevronIcon={chevronIcon}
        headerClassName={`${groupHeaderBox(headerStyle, look.edge)} ${overHeader && dnd.dragging?.kind === 'agent' ? 'bg-primary-light' : ''} ${dragged ? 'opacity-50' : ''}`}
        bodyClassName={bodyColor === '' ? undefined : `isolate ${bodyColor}`}
        onClick={() => onToggle(!open)}
        onKeyDown={(event) => {
          // The keys of a button inside the header are its own.
          if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) {
            return;
          }
          if (toggleKey(event, open, onToggle)) {
            return;
          }
          if (event.key === 'e' && onConfig !== undefined) {
            event.preventDefault();
            const box = event.currentTarget.getBoundingClientRect();
            onConfig({ x: box.right - 280, y: box.bottom });
          }
        }}
        onContextMenu={(event) => {
          if (onConfig !== undefined) {
            event.preventDefault();
            onConfig({ x: event.clientX, y: event.clientY });
          }
        }}
        dndHeaderProps={dnd.header(groupId)}
        dndBlockProps={dnd.block(groupId)}
        headerContent={headerContent}
        bodyContent={bodyContent}
        dataGroupEndId={section.id}
        draggingAgent={dnd.dragging?.kind === 'agent'}
        dndEndProps={dnd.end(groupId)}
        overEnd={overEnd}
        dataGroupId={group?.id}
        dataUngrouped={group === null}
        dataSectionId={section.id}
        ariaLabel={name}
      />
    </VerticalStack>
  );
}
