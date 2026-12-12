/**
 * @fork
 * @upstream none
 * @lacks Text has no 13px size and its truncate needs a width cap inside a flex line
 * @considered Text
 */

import type { ReactNode } from 'react';

export function InlineSecondaryFork({ textClass, children }: { textClass: string; children: ReactNode }) {
  return <span className={`min-w-0 truncate text-muted-tint ${textClass}`}>{children}</span>;
}
