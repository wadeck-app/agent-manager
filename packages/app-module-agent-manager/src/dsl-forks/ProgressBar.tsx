/**
 * @fork
 * @upstream ProgressBar
 * @lacks a segmented progress bar with multiple coloured segments representing different status categories
 * @considered VerticalStack, HorizontalStack
 */

import type { SubagentStatus } from '../commons/subagentStatusLook.js';
import { STATUS_LOOK } from '../commons/subagentStatusLook.js';

export interface ProgressSegment {
  status: SubagentStatus;
  count: number;
  look: (typeof STATUS_LOOK)[SubagentStatus];
}

export interface ProgressBarProps {
  segments: readonly ProgressSegment[];
  total: number;
  label: string;
  slim?: boolean;
}

export function ProgressBar({ segments, total, label, slim = false }: ProgressBarProps) {
  return (
    <div role="img" aria-label={label} className={`flex w-full overflow-hidden rounded-full bg-muted-bg ${slim ? 'h-1.5' : 'h-2.5'}`}>
      {segments.map((segment) => (
        <span key={segment.status} className={segment.look.bar} style={{ width: `${(segment.count / total) * 100}%` }} />
      ))}
    </div>
  );
}
