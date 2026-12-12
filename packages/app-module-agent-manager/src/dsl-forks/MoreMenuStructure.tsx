/**
 * @fork
 * @upstream MoreMenuShell
 * @lacks a relative wrapper for positioning and a horizontal divider between popup sections with custom color (neither Popover nor Divider alone provide this combination)
 * @considered Popover, Divider
 */

import type { ReactNode } from 'react';


export interface MoreMenuStructureProps {
  children: ReactNode;
}

const WRAPPER_CLASS = 'relative flex shrink-0';

export function MoreMenuStructure({ children }: MoreMenuStructureProps) {
  return <div className={WRAPPER_CLASS}>{children}</div>;
}
