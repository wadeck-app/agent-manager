import { ContextMenu, HorizontalStack, Icon, type ContextMenuItem } from '@wadeck-app/dsl-ui';
import { useEffect } from 'react';
import type { AgentRow } from '#dsl-components/data/types.js';

/** What the menu of a row can do; an absent function removes its item (a list without custom groups has no Move). */
export interface RowMenuActions {
  move?: () => void;
  flag?: (flag: boolean) => void;
  unread?: (unread: boolean) => void;
  pin?: (pinned: boolean) => void;
  seen?: () => void;
}

/**
 * The menu of an agent row (the "..." button at the end of the row, a right-click, or the context-menu key or Shift+F10 on the focused row): every action of
 * the row in one place, so none depends on hover. It is the library ContextMenu (arrows, Home and End move, Enter picks, Escape or a press outside closes), opened
 * at the point of the window the row gave. Sections, with a divider between: Move to a group; flag, mark as unread and pin; mark as seen (a finished agent). None of
 * the actions destroys anything, so no item is styled as dangerous. Choosing an item acts and closes the menu. Mark as unread shows the blue "finished, not
 * seen" dot until the agent is selected (the Herdr behavior).
 * Note: G-0 awaits icons folder-input, flag, flag-off, pin, pin-off, eye, circle-dot in dsl-ui.
 */
export function RowMenu({ session, anchor, onClose, actions }: { session: AgentRow; anchor: { x: number; y: number }; onClose: () => void; actions: RowMenuActions }) {
  const { move, flag, unread, pin, seen } = actions;
  // The focus was on the row or on its button when the menu opened: it goes back there when the menu closes (the library has no control to return to, its trigger is a point).
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (before?.isConnected === true) {
        before.focus();
      }
    };
  }, []);

  // The marker lets the stylesheet recognize the menu of a row in its portal. flag-off is not in the dsl-ui icon registry: the flag icon serves both states.
  const menuIcon = (name: string) => (
    <HorizontalStack as="span" data-am-menu="">
      <Icon name={name} size="md" />
    </HorizontalStack>
  );
  const sections: ContextMenuItem[][] = [
    move === undefined ? [] : [{ label: 'Move to a group...', icon: menuIcon('folder-input'), onClick: move }],
    [
      ...(flag === undefined ? [] : [{ label: session.flagged ? 'Remove the flag' : 'Flag', icon: menuIcon('flag'), onClick: () => flag(!session.flagged) }]),
      ...(unread === undefined ? [] : [{ label: session.unread ? 'Mark as read' : 'Mark as unread', icon: menuIcon('circle-dot'), onClick: () => unread(!session.unread) }]),
      ...(pin === undefined ? [] : [{ label: session.pinned ? 'Unpin' : 'Pin', icon: menuIcon(session.pinned ? 'pin-off' : 'pin'), onClick: () => pin(!session.pinned) }]),
    ],
    seen === undefined || session.state !== 'done' ? [] : [{ label: 'Mark as seen', icon: menuIcon('eye'), onClick: seen }],
  ].filter((section) => section.length > 0);
  const items = sections.flatMap((section, index): ContextMenuItem[] => (index === 0 ? section : [{ label: '', separator: true, onClick: () => undefined }, ...section]));

  return (
    <ContextMenu
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      side="bottom"
      align="start"
      items={items}
      anchorPoint={anchor}
    />
  );
}
