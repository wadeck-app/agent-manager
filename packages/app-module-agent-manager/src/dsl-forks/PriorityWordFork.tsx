/**
 * @fork
 * @upstream none
 * @lacks Text with focusable cannot carry role img with a fixed aria-label and a reserved width
 * @considered Text, Tooltip
 */

import { PRIORITY_SLOT } from '../commons/sendStatusClasses.js';

export function PriorityWordFork({ children }: { children: string }) {
  return (
    <span role="img" aria-label="Interrupt now" tabIndex={0} data-send-slot="priority" className={`${PRIORITY_SLOT} text-warning-text`}>
      {children}
    </span>
  );
}
