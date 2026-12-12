/**
 * @fork
 * @upstream MoreMenuShell
 * @lacks a relative wrapper for positioning and a horizontal divider between popup sections with custom color (neither Popover nor Divider alone provide this combination)
 * @considered Popover, Divider
 */

import type { ReactNode } from 'react';

// @formatter:off
const DIVIDER_CLASS = 'border-t border-[color:color-mix(in_srgb,var(--color-border)_60%,var(--color-muted))]';
// @formatter:on

export function MoreMenuSection({ children }: { children: ReactNode }) {
  return <div className={DIVIDER_CLASS}>{children}</div>;
}
