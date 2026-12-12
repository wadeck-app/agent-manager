/**
 * @fork
 * @upstream PanelContainer
 * @lacks a wrapper that marks a Popover panel as module-owned (data attribute) and applies rounded corners with outline reset, with custom styling
 * @considered VerticalStack, Card
 */

import type { ReactNode } from 'react';

export interface NamedPanelForkProps {
  mark: Record<string, string>;
  focusable: boolean;
  children: ReactNode;
}

export function NamedPanelFork({ mark, focusable, children }: NamedPanelForkProps) {
  return (
    <div {...mark} tabIndex={focusable ? -1 : undefined} className="rounded-lg outline-none">
      {children}
    </div>
  );
}
