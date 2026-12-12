/**
 * @fork
 * @upstream FloatingActionToolbar
 * @lacks absolute positioning with group-hover state, media query-based responsive behavior (hover:none), and opacity transitions on hover/focus
 * @considered HorizontalStack, ActionBar
 */
import type { ReactNode } from 'react';

export interface ChatMessageToolbarProps {
  children: ReactNode;
}

// @formatter:off
const TOOLBAR_CLASS = "group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:static [@media(hover:none)]:justify-end [@media(hover:none)]:border-0 [@media(hover:none)]:bg-transparent [@media(hover:none)]:opacity-100";
// @formatter:on

export function ChatMessageToolbar({ children }: ChatMessageToolbarProps) {
  return (
    <div
      data-chat-toolbar=""
      style={{
        position: 'absolute',
        right: 4,
        top: 0,
        zIndex: 10,
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        borderRadius: 4,
        border: '1px solid var(--color-border)',
        backgroundColor: 'var(--color-surface)',
        paddingLeft: 4,
        paddingRight: 4,
        opacity: 0,
      }}
      className={TOOLBAR_CLASS}
    >
      {children}
    </div>
  );
}
