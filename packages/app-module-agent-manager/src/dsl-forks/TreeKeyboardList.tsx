/**
 * @fork
 * @upstream VerticalStack
 * @lacks VerticalStack takes no onKeyDown by design, and the arrow, Home and End keys of the folder tree are one handler on its list element
 * @considered VerticalStack as ul with role tree (no key handler), TreeView (nodes are a label only: no lazy children, no status lines)
 */

import type { KeyboardEvent, ReactNode, RefObject } from 'react';

export interface TreeKeyboardListProps {
  /** The accessible name of the tree. */
  ariaLabel: string;
  /** Keys pressed while the focus is on a row of the tree. */
  onKeyDown: (event: KeyboardEvent<HTMLUListElement>) => void;
  /** The list element, to find the focused row. */
  listRef: RefObject<HTMLUListElement | null>;
  children: ReactNode;
}

/** The list of a keyboard-driven tree: a plain `ul` with the tree role and one key handler for all of its rows. */
export function TreeKeyboardList({ ariaLabel, onKeyDown, listRef, children }: TreeKeyboardListProps) {
  return (
    <ul ref={listRef} role="tree" aria-label={ariaLabel} onKeyDown={onKeyDown}>
      {children}
    </ul>
  );
}
