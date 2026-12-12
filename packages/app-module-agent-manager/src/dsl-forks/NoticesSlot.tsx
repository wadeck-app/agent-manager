import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream DataSlot
 * @lacks a slot container that holds data attributes for test query selection without styling or markup; HorizontalStack does not support bare data attributes on wrapper elements
 * @considered HorizontalStack
 */

export function NoticesSlot({ children }: { children: ReactNode }) {
  return <div data-notices-slot="">{children}</div>;
}
