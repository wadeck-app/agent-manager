import { Tooltip, useDateFormat } from '@wadeck-app/dsl-ui';
import { relativeTime } from './format.js';
import { TimeLabelFork } from '../../../dsl-forks/detail/log/TimeLabelFork.js';

/** The time of a row: relative text with the exact time in its tooltip. The tooltip never holds the relative text: it ticks, and a card whose text changes while it is read is a flicker. */
export function TimeLabel({ timestamp, now }: { timestamp: number | undefined; now: number }) {
  if (timestamp === undefined) {
    return null;
  }
  const formatter = useDateFormat();
  const exact = formatter.exact(timestamp);
  return (
    <Tooltip content={exact}>
      <TimeLabelFork timestamp={timestamp} relativeText={relativeTime(timestamp, now)} />
    </Tooltip>
  );
}
