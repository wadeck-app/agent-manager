import type { ReactNode } from 'react';
import { RowButton, Tooltip } from '../deps.js';

const RAIL_COUNT_BUTTON = 'flex flex-col items-center gap-1 rounded text-xs text-muted hover:text-content';

/**
 * A button of the collapsed right rail: an icon with its number BELOW it (the pattern of the sub-agent total), a tooltip on the left that says what the number
 * is, and ONE accessible name (the icon and the number are hidden from assistive technology). No number is drawn when `count` is undefined or 0 (the label says it).
 */
export function RailCountButton({ label, count, icon, tip, rows, onClick, dataAttr }: { label: string; count: number | undefined; icon: ReactNode; tip: string; rows?: { label: string; value: string }[]; onClick: () => void; dataAttr: string }) {
  return (
    <Tooltip side="left" content={tip} {...(rows === undefined ? {} : { rows, maxWidth: 'sm' as const })} describe={false}>
      <RowButton aria-label={label} onClick={onClick} {...{ [dataAttr]: '' }} className={RAIL_COUNT_BUTTON}>
        <span aria-hidden="true" className="flex flex-col items-center gap-1">
          {icon}
          {count !== undefined && count > 0 ? <span className="tabular-nums text-content">{count}</span> : null}
        </span>
      </RowButton>
    </Tooltip>
  );
}
