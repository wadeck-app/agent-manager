/**
 * @fork
 * @upstream RailCountButton
 * @lacks a vertical flex layout with an icon and optional count text below, in a compact button style
 * @considered IconButton, VerticalStack
 */

import { Icon } from '@wadeck-app/dsl-ui';

// Icon with count below: flex column, compact gap, muted text with hover effect, monospace count
const RAIL_COUNT_BUTTON = 'flex flex-col items-center gap-1 rounded text-xs text-muted hover:text-content';
const COUNT_TEXT = 'tabular-nums text-content';

export function RailCountButtonContent({ count, icon, tone }: { count: number | undefined; icon: string; tone?: 'warning' }) {
  return (
    <span aria-hidden="true" className={RAIL_COUNT_BUTTON}>
      <Icon name={icon} {...(tone === undefined ? {} : { tone })} />
      {count !== undefined && count > 0 ? <span className={COUNT_TEXT}>{count}</span> : null}
    </span>
  );
}
