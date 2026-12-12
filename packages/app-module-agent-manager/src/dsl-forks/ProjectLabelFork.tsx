/**
 * @fork
 * @upstream FlexRowWithTruncation
 * @lacks truncation at 65% and conditional wrapping of secondary text via native className
 * @considered HorizontalStack, VerticalStack
 */

import type { ReactNode } from 'react';

/** `folder` and `secondary` are drawn by the business component (highlighting, secondary text); `secondary` is null when there is nothing to add. */
export function ProjectLabelFork({ strong, folder, secondary }: { strong: string; folder: ReactNode; secondary: ReactNode }) {
  return (
    <span data-tip-fill="" className={`flex min-w-0 items-center gap-2`}>
      <span className={`max-w-[65%] shrink-0 truncate ${strong}`}>{folder}</span>
      {secondary}
    </span>
  );
}
