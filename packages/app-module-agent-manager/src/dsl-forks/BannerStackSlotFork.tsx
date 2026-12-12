import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream BannerSlotContainer
 * @lacks a banner slot wrapper with max-height, overflow, and border styling using native div and Tailwind classes, composable with BannerStackSlot; VerticalStack does not support the max-height and scroll semantics needed
 * @considered VerticalStack
 */

const STACK_SLOT = 'max-h-[35%] shrink-0 overflow-y-auto border-t border-border bg-surface px-3 py-1';

export function BannerStackSlotFork({ children }: { children: ReactNode }) {
  return <div className={STACK_SLOT}>{children}</div>;
}
