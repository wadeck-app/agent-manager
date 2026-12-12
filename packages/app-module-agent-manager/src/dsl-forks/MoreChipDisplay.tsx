/**
 * @fork
 * @upstream Badge
 * @lacks 'a focusable count chip whose keyboard tooltip is the structured rows of the caller (Badge only takes a plain title and wraps it in its own tooltip)'
 * @considered Badge, Tooltip
 */
import type { ReactNode } from 'react';

export interface MoreChipDisplayProps {
  ariaLabel: string;
  chipClass: string;
  children: ReactNode;
}

/** The "+N" chip of the header line: a neutral focusable chip, its accessible name lists what it hides. The caller wraps it in a Tooltip. */
export function MoreChipDisplay({ ariaLabel, chipClass, children }: MoreChipDisplayProps) {
  return (
    <span tabIndex={0} data-line-more="" aria-label={ariaLabel} className={`${chipClass} shrink-0 tabular-nums`}>
      {children}
    </span>
  );
}
