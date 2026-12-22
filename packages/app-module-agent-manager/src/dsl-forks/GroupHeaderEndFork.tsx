/**
 * @fork
 * @upstream GroupHeaderEnd
 * @lacks pushing itself to the end of a header that is not a dsl-ui stack (the treeitem box of a group), never shrinking, with the same column gap as a row
 * @considered HorizontalStack
 */

import type { ReactNode } from 'react';
import { ROW_END_GAP } from '../commons/herdrRowClasses.js';

/** The end of a group header: its columns sit at the right edge, where the "..." and state columns of the rows are. */
export function GroupHeaderEndFork({ children }: { children: ReactNode }) {
  return (
    <span data-group-header-end="" className={`ml-auto flex shrink-0 items-center ${ROW_END_GAP}`}>
      {children}
    </span>
  );
}
