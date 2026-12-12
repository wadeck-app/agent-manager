/**
 * @fork
 * @upstream Badge
 * @lacks a fixed-width text slot with monospace styling and warning tone
 * @considered Badge, Text
 */

import { PRIORITY_SLOT } from '../commons/sendStatusClasses.js';

export function PriorityWordFork({ children }: { children: string }) {
  return (
    <span role="img" aria-label="Interrupt now" tabIndex={0} data-send-slot="priority" className={`${PRIORITY_SLOT} text-warning-text`}>
      {children}
    </span>
  );
}
