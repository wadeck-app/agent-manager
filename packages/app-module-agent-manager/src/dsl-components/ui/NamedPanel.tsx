import type { ReactNode } from 'react';

/** Marks a library Popover panel as one of the module: styles/agents.css gives it the module popup surface (see ui/popupSurface.ts). */
export const PANEL_MARK = 'data-am-popover';

export interface NamedPanelProps {
  className: string;
  /** Makes the panel focusable by script (tabindex -1). */
  focusable: boolean;
  children: ReactNode;
}

/** The inside of a PanelPopover: carries the module mark and look (the accessible name of the dialog around it is the `ariaLabel` of the library Popover). */
export function NamedPanel({ className, focusable, children }: NamedPanelProps) {
  const mark = { [PANEL_MARK]: '' };
  return (
    <div {...mark} tabIndex={focusable ? -1 : undefined} className={`rounded-lg outline-none ${className}`}>
      {children}
    </div>
  );
}
