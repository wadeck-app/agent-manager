import type { HTMLAttributes, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import type { AgentRow } from '#dsl-components/data/types.js';
import { stateTint } from '#dsl-components/logic/list/herdrRow.js';
import { agentId } from '#dsl-components/logic/states.js';
import { visibleSessionIds } from '#dsl-components/workspace/state/usePageShortcuts.js';
import { useRowLook } from './RowLookContext.js';
import { useSelection } from '../selection.js';
import { OptionShellRow } from '#dsl-forks/OptionShellRow.js';
import { RowCheckbox } from '../rowactions/RowCheckbox.js';
import { REMOTE_READ_ONLY_REASON } from '#dsl-components/remote/remoteRows.js';

export interface OptionShellProps {
  session: AgentRow;
  selected: boolean;
  /** Holds the tab stop of the list (roving tabindex). */
  tabbable: boolean;
  onSelect: (sessionId: string) => void;
  role?: 'option' | 'treeitem';
  level?: number;
  /** A row that can open (sub-agents): its state; undefined for a row that cannot. */
  expanded?: boolean;
  /** Replaces the default selected and idle looks (the Herdr rows tint themselves by state). */
  look?: { selected: string; idle: string };
  /** Extra attributes of the row (the drag and drop handlers of the Tree list). */
  rowProps?: Pick<HTMLAttributes<HTMLDivElement>, 'draggable' | 'onDragStart' | 'onDragEnd' | 'onDragOver' | 'onDrop'>;
  /** Opens the menu of the row at a point of the window: a right-click, the context-menu key or Shift+F10 (which report no pointer: the menu opens under the row). */
  onMenu?: (anchor: { x: number; y: number }) => void;
  /** The row has several lines (Groups, Inbox): in the selection mode its checkbox sits on the first line, with the state icon, instead of the middle of the row. */
  multiline?: boolean;
  /** The Herdr row box (a 30 px row with side margins) instead of the plain full-width row. */
  herdrBox?: boolean;
  /** The row is being dragged: drawn half transparent. */
  dragged?: boolean;
  children: ReactNode;
}

/** The selectable row of every list: the option role, roving tabindex, the data the keyboard hook reads, the selection and focus looks. */
export function OptionShell({ session, selected, tabbable, onSelect, role = 'option', level, expanded, look, rowProps, onMenu: menuAsked, multiline = false, herdrBox = false, dragged = false, children }: OptionShellProps) {
  const id = agentId(session);
  // An agent of another machine can be opened and nothing else: no menu, no drag, no ticking (a batch must never reach it).
  const remote = session.remote !== undefined;
  const onMenu = remote ? undefined : menuAsked;
  const selectionApi = useSelection();
  const selection = remote ? null : selectionApi;
  // The open row keeps the primary look; any other row has the tint of its state (needs you, finished and unseen, flagged), the same in every list mode.
  const tint = stateTint(session.state, session.flagged, session.unread, useRowLook());
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    // Space selects like a click (Enter is the list's: select and go to the composer).
    if (event.key === ' ' && event.target === event.currentTarget) {
      event.preventDefault();
      onSelect(id);
      return;
    }
    // The context-menu key and Shift+F10 open the menu of the row (the browser may or may not turn them into a contextmenu event: handled here, once).
    if (onMenu !== undefined && event.target === event.currentTarget && (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey))) {
      event.preventDefault();
      const box = event.currentTarget.getBoundingClientRect();
      onMenu({ x: box.left + 24, y: box.bottom });
      return;
    }
    // X ticks the box of the focused row (the keyboard way to build a selection); Escape (handled by the page) clears it.
    if (event.key === 'x' && selection !== null && !event.ctrlKey && !event.metaKey && !event.altKey && event.target === event.currentTarget) {
      event.preventDefault();
      selection.toggle(id);
    }
  };
  // Shift click adds the range from the last ticked row, Ctrl or Cmd click toggles the row; a plain click opens it (the selection is kept).
  const onClick = (event: MouseEvent<HTMLDivElement>): void => {
    if (selection !== null && event.shiftKey) {
      selection.selectRange(id, visibleSessionIds());
    } else if (selection !== null && (event.ctrlKey || event.metaKey)) {
      selection.toggle(id);
    } else {
      onSelect(id);
    }
  };
  return (
    <OptionShellRow
      id={id}
      selected={selected}
      tabbable={tabbable}
      role={role}
      level={level}
      expanded={expanded}
      tint={tint}
      look={look}
      multiline={multiline}
      herdrBox={herdrBox}
      dragged={dragged}
      dimmed={session.remote?.row.stale === true}
      selected_in_multi={selection?.isSelected(id) === true}
      selection_mode={selection?.mode === true}
      display_name={session.displayName}
      checkbox={<RowCheckbox id={id} name={session.displayName} {...(remote ? { greyReason: REMOTE_READ_ONLY_REASON } : {})} />}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onMouseDown={(event) => {
        if (selection !== null && event.shiftKey) {
          event.preventDefault();
        }
      }}
      onContextMenu={(event) => {
        if (onMenu !== undefined) {
          event.preventDefault();
          const box = event.currentTarget.getBoundingClientRect();
          onMenu(event.clientX === 0 && event.clientY === 0 ? { x: box.left + 24, y: box.bottom } : { x: event.clientX, y: event.clientY });
        }
      }}
      rowProps={remote ? undefined : rowProps}
    >
      {children}
    </OptionShellRow>
  );
}
