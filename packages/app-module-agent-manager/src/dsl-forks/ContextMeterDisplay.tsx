/**
 * @fork
 * @upstream Badge
 * @lacks 'a focusable badge that displays a custom tone color (not in Badge palette) with keyboard-accessible tooltip'
 * @considered Badge
 */

import type { ReactNode } from 'react';
import { chipClass } from '../commons/chipClasses.js';
import { FOCUS_RING } from '../commons/uiUtils.js';

// The shared neutral chip, focusable so its tooltip also opens from the keyboard.
const CHIP = `${chipClass('neutral')} ${FOCUS_RING}`;

export interface ContextMeterDisplayProps {
  ariaLabel: string;
  toneClass: string;
  children: ReactNode;
}

/** Styled container for the context meter percentage: a neutral chip with focus ring, holding the percentage text. */
export function ContextMeterDisplay({ ariaLabel, toneClass, children }: ContextMeterDisplayProps) {
  return (
    <div role="img" aria-label={ariaLabel} tabIndex={0} className={CHIP}>
      <span aria-hidden="true" className={`tabular-nums ${toneClass}`}>
        {children}
      </span>
    </div>
  );
}
