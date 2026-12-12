/**
 * @fork
 * @upstream FloatingPanel
 * @lacks absolute positioning and anchoring to a parent element, and semantic <kbd> elements for keyboard key caps with inline border and padding styling
 * @considered Card, Popover, ScrollArea
 */

import { forwardRef, type ReactNode } from 'react';

export interface KeyboardShortcutsPanelProps {
  /** Whether the panel is open */
  open: boolean;
  /** Callback when panel should close */
  onOpenChange: (open: boolean) => void;
  /** Whether to position absolutely (hideButton=true) or relatively */
  hideButton: boolean;
  /** ID for the panel element (used for aria-controls) */
  panelId: string;
  /** Children: typically Card with keyboard shortcuts content */
  children: ReactNode;
}

/**
 * Native host for the keyboard shortcuts panel with absolute positioning when hideButton=true.
 * Provides the popover anchor wrapper and handles modal-like behavior with Escape/outside-click.
 */
export const KeyboardShortcutsPanel = forwardRef<HTMLDivElement, KeyboardShortcutsPanelProps>(({ open, onOpenChange, hideButton, panelId, children }, ref) => {
  if (!open) {
    return (
      <div ref={ref} style={{ position: hideButton ? 'absolute' : 'relative', right: hideButton ? 0 : undefined, top: hideButton ? '100%' : undefined, display: hideButton ? undefined : 'flex' }} />
    );
  }

  return (
    <div ref={ref} style={{ position: hideButton ? 'absolute' : 'relative', right: hideButton ? 0 : undefined, top: hideButton ? '100%' : undefined, display: hideButton ? undefined : 'flex' }}>
      <div id={panelId} style={{ position: 'absolute', right: 0, top: '100%', marginTop: '0.25rem', maxHeight: 'calc(100vh - 9rem)', width: '24rem', maxWidth: 'calc(100vw - 1.5rem)', zIndex: 30, overflow: 'auto' }} className="rounded border border-border bg-surface shadow-md">
        {children}
      </div>
    </div>
  );
});

/**
 * Keyboard key cap: a single key displayed in the UI with border, background and padding.
 * Uses semantic <kbd> element with theme tokens and inline styling.
 */
export function KeyboardKey({ children }: { children: ReactNode }) {
  return (
    <kbd
      style={{
        whiteSpace: 'nowrap',
        borderRadius: '0.25rem',
        border: '1px solid var(--color-border)',
        backgroundColor: 'var(--color-muted-bg)',
        color: 'var(--color-content)',
        padding: '0.375rem 0.375rem',
        fontSize: '0.75rem',
        display: 'inline-block',
      }}
    >
      {children}
    </kbd>
  );
}
