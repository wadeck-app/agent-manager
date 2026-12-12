import { Icon, Tooltip } from '@wadeck-app/dsl-ui';
import { RowButton } from '../deps.js';
import { RailCountButtonContent } from '../../../dsl-forks/detail/log/RailCountButtonContent.js';

/**
 * A button of the collapsed right rail: an icon with its number BELOW it (the pattern of the sub-agent total), a tooltip on the left that says what the number
 * is, and ONE accessible name (the icon and the number are hidden from assistive technology). No number is drawn when `count` is undefined or 0 (the label says it).
 * The icon is a dsl-ui icon name.
 */
export function RailCountButton({ label, count, icon, tone, tip, rows, onClick, dataAttr }: { label: string; count: number | undefined; icon: string; tone?: 'warning'; tip: string; rows?: { label: string; value: string }[]; onClick: () => void; dataAttr: string }) {
  return (
    <Tooltip side="left" content={tip} {...(rows === undefined ? {} : { rows, maxWidth: 'sm' as const })} describe={false}>
      <RowButton aria-label={label} onClick={onClick} {...{ [dataAttr]: '' }}>
        <RailCountButtonContent count={count} icon={icon} tone={tone} />
      </RowButton>
    </Tooltip>
  );
}
