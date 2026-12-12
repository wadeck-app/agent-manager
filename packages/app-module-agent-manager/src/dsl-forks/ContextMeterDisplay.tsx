/**
 * @fork
 * @upstream Badge
 * @lacks 'a focusable badge that displays a custom tone color (not in Badge palette) with keyboard-accessible tooltip'
 * @considered Badge
 */

import type { ReactNode } from 'react';

export interface ContextMeterDisplayProps {
  ariaLabel: string;
  toneClass: string;
  children: ReactNode;
  chipClass: string;
}

/** Styled container for the context meter percentage: a neutral chip with focus ring, holding the percentage text. */
export function ContextMeterDisplay({ ariaLabel, toneClass, children, chipClass }: ContextMeterDisplayProps) {
  return (
    <div role="img" aria-label={ariaLabel} tabIndex={0} className={chipClass}>
      <span aria-hidden="true" className={`tabular-nums ${toneClass}`}>
        {children}
      </span>
    </div>
  );
}
