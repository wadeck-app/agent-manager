/**
 * @fork
 * @upstream none
 * @lacks Badge.icon takes a name only (this chip needs an element icon) and Badge.label takes text only (the chip holds nodes)
 * @considered Badge
 */

import type { HTMLAttributes, ReactNode } from 'react';
import { CHIP_BASE, CHIP_XS, type ChipSize, type ChipVariant } from '../commons/chipClasses.js';

// Re-export types for downstream imports
export type { ChipSize, ChipVariant } from '../commons/chipClasses.js';

const VARIANT: Record<ChipVariant, string> = {
  neutral: 'border-border bg-muted-bg text-muted-tint',
  info: 'border-hue-blue/30 bg-hue-blue-bg text-hue-blue',
  warning: 'border-warning/30 bg-warning-bg text-warning-text',
  danger: 'border-hue-red/30 bg-hue-red-bg text-hue-red',
  success: 'border-hue-green/30 bg-hue-green-bg text-hue-green',
  // A hue with no status meaning (the Background host): same tokens as the other hues, so the dark theme follows.
  purple: 'border-hue-purple/30 bg-hue-purple-bg text-hue-purple',
};

export interface ChipFallbackProps extends HTMLAttributes<HTMLSpanElement> {
  variant: ChipVariant;
  size?: ChipSize;
  icon?: ReactNode;
  children: ReactNode;
  'data-state-chip'?: string;
  'data-liveness-unproved'?: string;
}

/** Native span fallback for Chip: purple variant or ReactNode icons that Badge cannot express. */
export function ChipFallback({ variant, size = 'sm', icon, className, children, ...rest }: ChipFallbackProps) {
  const baseClass = size === 'xs' ? CHIP_XS : CHIP_BASE;
  const finalClassName = `${baseClass} ${VARIANT[variant]}${className === undefined ? '' : ` ${className}`}`;

  return (
    <span {...rest} className={finalClassName}>
      {icon === undefined ? null : (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {icon}
        </span>
      )}
      {children}
    </span>
  );
}
