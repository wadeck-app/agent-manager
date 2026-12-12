/**
 * @fork
 * @upstream CountDisplay
 * @lacks a styled numeric badge: a circle for 1-2 digits, a pill for more; no dsl-ui component offers height/padding/border constraints for inline count display
 * @considered Badge, Text
 */

import type { ReactNode } from 'react';

export type CountTone = 'primary' | 'neutral' | 'danger' | 'warning' | 'info';

/** The one shape of a count: a circle for one digit, a pill for more, at least 16 px high, digits of equal width. */
const COUNT_BADGE_BASE = 'inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[11px] font-semibold leading-none tabular-nums';

/** Classes are written in full: a class built at run time generates no CSS rule. */
const TONE: Record<CountTone, string> = {
  primary: 'bg-primary text-white',
  neutral: 'bg-muted-bg text-muted-tint',
  danger: 'border border-danger bg-danger-bg text-danger-text',
  warning: 'border border-warning bg-warning-bg text-warning-text',
  info: 'border border-border bg-info-bg text-info-text',
};

export interface CountBadgeForkProps {
  tone?: CountTone;
  children: ReactNode;
  /** Allowed for positioning (absolute corner badge, flex item margins) */
  className?: string;
}

/** A number on a button, a section or a tab. Position it with `className` (a corner badge adds `absolute`); the badge itself never decides where it sits. */
export function CountBadgeFork({ tone = 'neutral', className, children }: CountBadgeForkProps) {
  return (
    <span className={`${COUNT_BADGE_BASE} ${TONE[tone]}${className === undefined ? '' : ` ${className}`}`}>
      {children}
    </span>
  );
}
