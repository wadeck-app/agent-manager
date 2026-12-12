/**
 * @fork
 * @upstream ColoredStatusIcon
 * @lacks dsl-ui Icon cannot apply custom semantic color tokens (text-hue-yellow, text-hue-red, etc.) or CSS animations (animate-spin)
 * @considered Icon, Badge
 */

import React from 'react';
import { CircleCheck, CircleDashed, CircleHelp, CircleX, LoaderCircle, type LucideIcon } from 'lucide-react';
import type { SubagentStatus } from '../commons/subagentStatusLook.js';

/** Shape AND colour: a spinner is active, a check finished, a cross failed, a dashed circle idle, a question mark unknown. */
const STATUS_ICON: Record<SubagentStatus, LucideIcon> = { active: LoaderCircle, finished: CircleCheck, failed: CircleX, idle: CircleDashed, unknown: CircleHelp };

export interface StatusChipProps {
  status: SubagentStatus;
  count: number;
  name: string;
  textClass: string;
  iconClass: string;
  vertical?: boolean;
}

export function StatusChip({ status, count, name, textClass, iconClass, vertical }: StatusChipProps) {
  const Icon = STATUS_ICON[status];
  return (
    <span role="img" aria-label={name} className={`inline-flex items-center gap-1 ${vertical ? 'flex-col' : ''} ${textClass}`}>
      <Icon aria-hidden="true" className={`h-am-icon-sm w-am-icon-sm ${iconClass}`} />
      <span aria-hidden="true">{count}</span>
    </span>
  );
}
