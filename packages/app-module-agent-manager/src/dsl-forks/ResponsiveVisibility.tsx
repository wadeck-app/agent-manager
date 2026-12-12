/**
 * @fork
 * @upstream ResponsiveVisibility
 * @lacks hides a block below a breakpoint with CSS only and always renders the same wrapper, so toggling it never remounts what it holds (a conditional wrapper would remount the search box and drop its focus)
 * @considered HorizontalStack, VerticalStack, ScrollArea
 */

import type { ReactNode } from 'react';

export interface ResponsiveVisibilityProps {
  /** Hide below this Tailwind breakpoint; absent = always shown. */
  hiddenBelow?: 'lg' | 'md' | 'sm';
  children: ReactNode;
}

const VISIBILITY = {
  lg: 'hidden lg:flex',
  md: 'hidden md:flex',
  sm: 'hidden sm:flex',
} as const;

/** A flex box filling the room that is left, hidden below a breakpoint by CSS: the children stay mounted whatever the width. */
export function ResponsiveVisibility({ hiddenBelow, children }: ResponsiveVisibilityProps) {
  return <div className={`min-w-0 flex-1 ${hiddenBelow === undefined ? 'flex' : VISIBILITY[hiddenBelow]}`}>{children}</div>;
}
