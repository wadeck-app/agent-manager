import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** Marks a library Popover panel as one of the module: styles/agents.css gives it the module popup surface (see ui/popupSurface.ts). */
export const PANEL_MARK = 'data-am-popover';

export interface NamedPanelProps {
  /** The accessible name of the library dialog element around this panel. */
  label: string;
  className: string;
  /** Makes the panel focusable by script (tabindex -1). */
  focusable: boolean;
  children: ReactNode;
}

/** The inside of a PanelPopover: carries the module mark and look, and names the library dialog that wraps it (the library gives it no name). */
export function NamedPanel({ label, className, focusable, children }: NamedPanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  // Set from the inside, before the focus moves in.
  useLayoutEffect(() => {
    const dialog = panel.current?.closest('[role="dialog"]');
    if (dialog === null || dialog === undefined) {
      throw new Error('PanelPopover: the library Popover panel (role="dialog") was not found around the content, its accessible name cannot be set.');
    }
    dialog.setAttribute('aria-label', label);
  }, [label]);
  const mark = { [PANEL_MARK]: '' };
  return (
    <div ref={panel} {...mark} tabIndex={focusable ? -1 : undefined} className={`rounded-lg outline-none ${className}`}>
      {children}
    </div>
  );
}
