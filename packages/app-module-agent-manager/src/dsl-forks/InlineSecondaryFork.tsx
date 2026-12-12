/**
 * @fork
 * @upstream Text
 * @lacks an inline text that truncates inside a flex line and shrinks before the name; Text truncate takes no minimum width or flex basis
 * @considered Text, HorizontalStack
 */

import type { ReactNode } from 'react';

export function InlineSecondaryFork({ textClass, children }: { textClass: string; children: ReactNode }) {
  return <span className={`min-w-0 truncate text-muted-tint ${textClass}`}>{children}</span>;
}
