import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream ScrollablePanel
 * @lacks a fixed-height scrollable panel with consistent border and background for picker lists
 * @considered SearchResultsPanel, ScrollArea
 */

const PICKER_PANEL = 'h-72 overflow-auto rounded border border-border bg-surface';

interface PalettePanelForkProps {
  children: ReactNode;
}

export function PalettePanelFork({ children }: PalettePanelForkProps) {
  return <div className={PICKER_PANEL}>{children}</div>;
}
