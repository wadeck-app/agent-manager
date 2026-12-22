/**
 * @fork
 * @upstream TimeColumn
 * @lacks a fixed width, right aligned box: the text inside changes every tick and must not change the width of the row end
 * @considered HorizontalStack, Text
 */

import type { ReactNode } from 'react';
import { ROW_TIME_COLUMN } from '../commons/herdrRowClasses.js';

/** The fixed width column of the age of a row (empty when the registry gives no time: the column keeps its width). */
export function TimeColumnFork({ children }: { children?: ReactNode }) {
  return (
    <span data-time-column="" className={ROW_TIME_COLUMN}>
      {children}
    </span>
  );
}
