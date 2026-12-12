import type { ReactNode } from 'react';
import { CountBadgeFork, type CountTone } from '../../dsl-forks/CountBadgeFork.js';

export type { CountTone };

export interface CountBadgeProps {
  tone?: CountTone;
  children: ReactNode;
  /** Allowed for positioning (absolute corner badge, flex item margins) */
  className?: string;
}

/** A number on a button, a section or a tab. Position it with `className` (a corner badge adds `absolute`); the badge itself never decides where it sits. */
export function CountBadge({ tone = 'neutral', className, children }: CountBadgeProps) {
  return <CountBadgeFork tone={tone} className={className}>{children}</CountBadgeFork>;
}
