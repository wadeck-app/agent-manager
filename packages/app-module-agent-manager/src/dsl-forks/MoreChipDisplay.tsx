/**
 * @fork
 * @upstream Badge
 * @lacks 'a focusable count chip whose keyboard tooltip is the structured rows of the caller (Badge only takes a plain title and wraps it in its own tooltip)'
 * @considered Badge, Tooltip
 */
import type { ReactNode } from 'react';
import { chipClass } from '../commons/chipClasses.js';
import { FOCUS_RING } from '../commons/uiUtils.js';

// The shared neutral chip, focusable so its tooltip also opens from the keyboard.
const CHIP = `${chipClass('neutral')} ${FOCUS_RING}`;

export interface MoreChipDisplayProps {
  ariaLabel: string;
  children: ReactNode;
}

/** The "+N" chip of the header line: a neutral focusable chip, its accessible name lists what it hides. The caller wraps it in a Tooltip. */
export function MoreChipDisplay({ ariaLabel, children }: MoreChipDisplayProps) {
  return (
    <span tabIndex={0} data-line-more="" aria-label={ariaLabel} className={`${CHIP} shrink-0 tabular-nums`}>
      {children}
    </span>
  );
}
