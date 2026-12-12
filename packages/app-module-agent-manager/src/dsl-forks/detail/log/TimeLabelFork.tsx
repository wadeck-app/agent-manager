/**
 * @fork
 * @upstream TimeTrigger
 * @lacks a time element trigger with semantic datetime attributes and monospace tabular styling for a row timestamp
 * @considered Tooltip, Text
 */
import { LOG_META } from '../../../commons/logRowStyles.js';

export interface TimeLabelForkProps {
  timestamp: number;
  relativeText: string;
}

export function TimeLabelFork({ timestamp, relativeText }: TimeLabelForkProps) {
  return (
    <time
      dateTime={new Date(timestamp).toISOString()}
      className={`shrink-0 whitespace-nowrap ${LOG_META} tabular-nums text-muted`}
    >
      {relativeText}
    </time>
  );
}
