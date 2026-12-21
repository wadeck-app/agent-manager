/**
 * @fork
 * @upstream FoldableGroup
 * @lacks a fold/unfold group header with treeitem role, aria-expanded/level, compound header with leading chevron, fold/unfold behavior, positioned drop-zone indicator that only exists conditionally during drag
 * @considered Collapsible
 */

import { Icon } from '@wadeck-app/dsl-ui';
import type { CSSProperties, KeyboardEvent, MouseEvent, ReactNode } from 'react';

export interface FoldableGroupProps {
  /** Group ID, null for Ungrouped. */
  groupId: string | null;
  /** Display name of the group. */
  name: string;
  /** Whether the group is expanded. */
  expanded: boolean;
  /** Whether this group header holds the tab stop (focus management). */
  tabbable: boolean;
  /** Chevron icon: 'chevron-down' or 'chevron-right' based on expanded state. */
  chevronIcon: string;
  /** Additional className for the header (styling, colors, states). */
  headerClassName: string;
  /** Additional className for the body background. */
  bodyClassName?: string;
  /** Body background style object. */
  bodyStyle?: CSSProperties;
  /** Header click handler (typically toggles expanded state). */
  onClick: () => void;
  /** Header keydown handler (fold/unfold, settings menu, etc.). */
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  /** Right-click/context menu handler on header. */
  onContextMenu: (event: MouseEvent<HTMLDivElement>) => void;
  /** DnD: spread onto header div (handlers from dnd.header(groupId)). */
  dndHeaderProps: Record<string, any>;
  /** DnD: spread onto root wrapper div (handlers from dnd.block(groupId)). */
  dndBlockProps: Record<string, any>;
  /** Drawn before the chevron: the select-all box of the selection mode, so it sits in the column of the boxes of the rows. Nothing when absent. */
  leading?: ReactNode;
  /** Header content (icons, name, count, buttons, etc.). */
  headerContent: ReactNode;
  /** Body content (rows, etc.). */
  bodyContent: ReactNode;
  /** Drop-zone end section ID for data attribute. */
  dataGroupEndId?: string;
  /** Whether an agent is currently being dragged. */
  draggingAgent?: boolean;
  /** DnD: spread onto drop-zone div (handlers from dnd.end(groupId)). */
  dndEndProps?: Record<string, any>;
  /** Whether the drop-zone end is highlighted. */
  overEnd?: boolean;
  /** Data attribute for group ID (optional, for testing). */
  dataGroupId?: string;
  /** Data attribute for Ungrouped marker (optional, for testing). */
  dataUngrouped?: boolean;
  /** Data attribute for section ID (optional, for testing). */
  dataSectionId?: string;
  /** Aria label for body. */
  ariaLabel: string;
}

export function FoldableGroup({
  groupId,
  name,
  expanded,
  tabbable,
  chevronIcon,
  headerClassName,
  bodyClassName,
  bodyStyle,
  onClick,
  onKeyDown,
  onContextMenu,
  dndHeaderProps,
  dndBlockProps,
  leading,
  headerContent,
  bodyContent,
  dataGroupEndId,
  draggingAgent,
  dndEndProps,
  overEnd,
  dataGroupId,
  dataUngrouped,
  dataSectionId,
  ariaLabel,
}: FoldableGroupProps) {
  return (
    <div
      data-custom-section={dataSectionId}
      {...dndBlockProps}
    >
      {/* Header with fold control, name, count, and settings */}
      <div
        role="treeitem"
        aria-level={1}
        aria-expanded={expanded}
        aria-selected={false}
        data-nav-item=""
        {...(dataGroupId !== undefined ? { 'data-group-id': dataGroupId } : {})}
        {...(dataUngrouped ? { 'data-ungrouped': '' } : {})}
        tabIndex={tabbable ? 0 : -1}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onContextMenu={onContextMenu}
        {...dndHeaderProps}
        className={`group relative flex cursor-pointer items-center gap-1.5 ${headerClassName} focus-visible:ring-inset`}
      >
        {leading}
        <Icon name={chevronIcon} size="sm" invisible={false} aria-hidden="true" tone="muted" />
        {headerContent}
      </div>

      {/* Body with content, displayed only when expanded */}
      {expanded ? (
        <div role="group" aria-label={ariaLabel} className={bodyClassName} style={bodyStyle}>
          {bodyContent}
          {/* The strip under the last item: a drop here puts the item at the bottom of the group. Its height is a constant (a drag changes no position on the page): the zone that catches the drop is an overlay that only exists while an item is dragged. */}
          <div data-group-end={dataGroupEndId} className="relative h-1">
            {draggingAgent ? <div data-group-end-zone="" {...dndEndProps} className="absolute inset-x-0 top-0 h-3" /> : null}
            {overEnd ? <span aria-hidden="true" data-drop-indicator="end" className="pointer-events-none absolute inset-x-0 top-1 z-10 h-0.5 bg-primary" /> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
