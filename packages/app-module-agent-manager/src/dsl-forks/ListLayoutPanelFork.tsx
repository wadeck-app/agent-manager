/**
 * @fork
 * @upstream PanelContainer
 * @lacks a vertical stack with responsive sizing (width, max-height, scroll) for popover panels that need to adapt to screen size
 * @considered VerticalStack, ScrollArea
 */

import type { ReactNode } from 'react';

export interface ListLayoutPanelForkProps {
  children: ReactNode;
}

const PANEL_CLASS = 'flex max-h-[calc(100vh-12rem)] w-[calc(100vw-1rem)] flex-col overflow-y-auto p-1 sm:w-80';

export function ListLayoutPanelFork({ children }: ListLayoutPanelForkProps) {
  return <div className={PANEL_CLASS}>{children}</div>;
}
