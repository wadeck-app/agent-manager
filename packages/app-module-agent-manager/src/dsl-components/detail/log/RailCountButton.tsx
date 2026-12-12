import { Icon, Tooltip } from '@wadeck-app/dsl-ui';
import { RowButton } from '../deps.js';

// Left on purpose: a count BELOW the icon, in a button with no fixed height, has no dsl-ui form (`IconButton` `badge` draws a corner badge, which this rail rejects, and its size is a fixed square).
const RAIL_COUNT_BUTTON = 'flex flex-col items-center gap-1 rounded text-xs text-muted hover:text-content';

/**
 * A button of the collapsed right rail: an icon with its number BELOW it (the pattern of the sub-agent total), a tooltip on the left that says what the number
 * is, and ONE accessible name (the icon and the number are hidden from assistive technology). No number is drawn when `count` is undefined or 0 (the label says it).
 * The icon is a dsl-ui icon name.
 */
export function RailCountButton({ label, count, icon, tone, tip, rows, onClick, dataAttr }: { label: string; count: number | undefined; icon: string; tone?: 'warning'; tip: string; rows?: { label: string; value: string }[]; onClick: () => void; dataAttr: string }) {
  return (
    <Tooltip side="left" content={tip} {...(rows === undefined ? {} : { rows, maxWidth: 'sm' as const })} describe={false}>
      <RowButton aria-label={label} onClick={onClick} {...{ [dataAttr]: '' }} className={RAIL_COUNT_BUTTON}>
        <span aria-hidden="true" className="flex flex-col items-center gap-1">
          <Icon name={icon} {...(tone === undefined ? {} : { tone })} />
          {count !== undefined && count > 0 ? <span className="tabular-nums text-content">{count}</span> : null}
        </span>
      </RowButton>
    </Tooltip>
  );
}
