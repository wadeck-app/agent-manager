import type { ReactNode } from 'react';
import { CountBadgeFork, type CountTone } from '../../dsl-forks/CountBadgeFork.js';

export type { CountTone };

export interface CountBadgeProps {
  tone?: CountTone;
  children: ReactNode;
}

/** A number on a button, a section or a tab. The badge never decides where it sits: its parent places it. */
export function CountBadge({ tone = 'neutral', children }: CountBadgeProps) {
  return <CountBadgeFork tone={tone}>{children}</CountBadgeFork>;
}
