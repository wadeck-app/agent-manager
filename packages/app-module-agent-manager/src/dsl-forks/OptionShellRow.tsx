/**
 * @fork
 * @upstream OptionRow
 * @lacks a styled option row with roving tabindex, selection checkbox, focus ring, and state-based tinting for accessible list interactions
 * @considered HorizontalStack VerticalStack ButtonAction
 */

import type { HTMLAttributes, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { HERDR_ROW_BOX } from '../commons/herdrRowClasses.js';
import { FOCUS_RING } from '../commons/uiUtils.js';

interface OptionShellRowProps {
  id: string;
  selected: boolean;
  tabbable: boolean;
  role: 'option' | 'treeitem';
  level?: number;
  expanded?: boolean;
  tint?: string;
  look?: { selected: string; idle: string };
  multiline: boolean;
  herdrBox: boolean;
  dragged: boolean;
  /** Drawn faded: the row shows a last known state (an agent of a machine that did not answer). */
  dimmed?: boolean;
  selected_in_multi?: boolean;
  selection_mode?: boolean;
  display_name: string;
  checkbox: ReactNode;
  children: ReactNode;
  onClick: (event: MouseEvent<HTMLDivElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onMouseDown: (event: MouseEvent<HTMLDivElement>) => void;
  onContextMenu: (event: React.MouseEvent<HTMLDivElement>) => void;
  rowProps?: Pick<HTMLAttributes<HTMLDivElement>, 'draggable' | 'onDragStart' | 'onDragEnd' | 'onDragOver' | 'onDrop'>;
}

export function OptionShellRow({
  id,
  selected,
  tabbable,
  role,
  level,
  expanded,
  tint,
  look,
  multiline,
  herdrBox,
  dragged,
  dimmed,
  selected_in_multi,
  selection_mode,
  display_name,
  checkbox,
  children,
  onClick,
  onKeyDown,
  onMouseDown,
  onContextMenu,
  rowProps,
}: OptionShellRowProps) {
  const rowClassName = `group relative cursor-pointer text-sm ${herdrBox ? HERDR_ROW_BOX : ''} ${dragged ? 'opacity-50' : dimmed === true ? 'opacity-60' : ''} ${
    look === undefined
      ? `border-l-2 ${
          selected
            ? 'border-primary bg-primary-light'
            : tint === undefined
              ? 'border-transparent hover:bg-muted-bg'
              : `border-transparent ${tint} hover:brightness-95`
        }`
      : selected
        ? look.selected
        : look.idle
  } ${FOCUS_RING} focus-visible:ring-inset ${selected_in_multi === true ? 'ring-2 ring-inset ring-primary' : ''}`;

  const lineClassName = selection_mode === true ? `flex h-full ${multiline ? 'items-start' : 'items-center'} gap-2` : 'contents';

  const bodyClassName = selection_mode === true ? 'h-full min-w-0 flex-1' : 'contents';

  return (
    <div
      role={role}
      aria-selected={selected}
      aria-level={level}
      aria-expanded={expanded}
      data-nav-item=""
      data-session-id={id}
      data-dimmed={dimmed === true ? 'true' : undefined}
      data-multi-selected={selected_in_multi === true ? 'true' : undefined}
      tabIndex={tabbable ? 0 : -1}
      onClick={onClick}
      onMouseDown={onMouseDown}
      onKeyDown={onKeyDown}
      onContextMenu={onContextMenu}
      {...rowProps}
      className={rowClassName}
    >
      <div data-row-line="" className={lineClassName}>
        {checkbox}
        <div className={bodyClassName}>{children}</div>
      </div>
    </div>
  );
}
