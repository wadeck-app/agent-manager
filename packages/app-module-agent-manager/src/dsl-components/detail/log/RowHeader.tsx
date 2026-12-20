import type { ReactNode } from 'react';
import { Collapsible, Icon, Text } from '@wadeck-app/dsl-ui';
import { ExpandMark } from '@/dsl-forks/ExpandMark.js';
import type { RowModel } from './rowModel.js';
import { TimeLabel } from './TimeLabel.js';
import { TooltipLines } from './TooltipLines.js';

const TONE = { normal: 'default', muted: 'muted', error: 'danger' } as const;

/**
 * One row of the log: the clickable title line (chevron, icon, label, summary) with the time beside it, and the body under it.
 * A row with nothing to open is a static line with a faint chevron in the same slot, and its summary is shown whole (it wraps).
 */
export function RowHeader({ model, expandable, open, onToggle, now, body }: { model: RowModel; expandable: boolean; open: boolean; onToggle: () => void; now: number; body: ReactNode }) {
  const header = (
    <>
      <Icon name={model.icon} size="sm" />
      <Text text={model.label} size="sm" weight="medium" tone={TONE[model.tone]} />
      {open ? null : <Text text={model.summary} mono tone="muted" truncate={expandable} />}
      {model.trailing ?? null}
    </>
  );
  return (
    <Collapsible
      bare
      // A tool call (and a group of them) is one line: the label and the chips (lines, time, status) keep their room, the command takes the rest and is cut.
      // The other rows flow onto further lines when narrow.
      wrap={model.role !== 'tool'}
      padding="none"
      header={header}
      marker={<ExpandMark open={open} enabled={expandable} />}
      expandable={expandable}
      open={open && expandable}
      onOpenChange={onToggle}
      {...(expandable && model.tooltip !== undefined ? { tooltip: <TooltipLines text={model.tooltip} /> } : {})}
      trailing={<TimeLabel timestamp={model.timestamp} now={now} />}
    >
      {body}
    </Collapsible>
  );
}
