/**
 * @fork
 * @upstream StatusColumn
 * @lacks fixed 28px width + centering for icon or pill layout with right alignment; dsl-ui has no fixed-width flex container
 * @considered HorizontalStack, VerticalStack
 */

import type { ReactNode } from 'react';

const STATUS_COLUMN = 'flex h-7 w-7 shrink-0 items-center justify-center';
const STATUS_COLUMN_PILL = 'flex h-7 min-w-7 shrink-0 items-center justify-end pr-1';

export function StatusColumnFork({
  children,
  pill = false,
  extraClasses = '',
}: {
  children: ReactNode;
  pill?: boolean;
  extraClasses?: string;
}) {
  return (
    <span
      data-status-column={pill ? 'pill' : 'icon'}
      className={`${pill ? STATUS_COLUMN_PILL : STATUS_COLUMN}${extraClasses === '' ? '' : ` ${extraClasses}`}`}
    >
      {children}
    </span>
  );
}
