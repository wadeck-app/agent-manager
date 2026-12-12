/**
 * @fork
 * @upstream ScrollListBox
 * @lacks a scrolling region for keyboard-navigable lists with focus restoration when items move (e.g., between groups) and removal, with custom role and event handlers
 * @considered ScrollArea
 */

import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export function ListScroll({ children, label, role = 'listbox', onKeyDown }: { children: ReactNode; label: string; role?: 'listbox' | 'tree'; onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const hadFocus = useRef(false);
  useLayoutEffect(() => {
    if (hadFocus.current && document.activeElement === document.body) {
      box.current?.querySelector<HTMLElement>('[aria-selected="true"][data-nav-item]')?.focus();
    }
  });
  return (
    <div
      ref={box}
      role={role}
      aria-label={label}
      aria-orientation="vertical"
      onKeyDown={onKeyDown}
      onFocus={() => {
        hadFocus.current = true;
      }}
      onBlur={(event) => {
        const target = event.target;
        // A blur caused by the removal of the element is not the user leaving: only a blur of an element that is still in the page counts.
        queueMicrotask(() => {
          if (target.isConnected) {
            hadFocus.current = false;
          }
        });
      }}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
    >
      {children}
    </div>
  );
}
