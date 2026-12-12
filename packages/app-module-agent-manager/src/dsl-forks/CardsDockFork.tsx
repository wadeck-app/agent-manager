import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream ScrollContainer
 * @lacks a flex container that scrolls vertically and clamps to max-height with a shrink factor in a flex parent
 * @considered ScrollArea
 */
export function CardsDockFork({ children }: { children: ReactNode }) {
  return (
    <div data-cards-dock="" className="flex min-h-0 max-h-[50%] shrink flex-col overflow-y-auto">
      {children}
    </div>
  );
}
