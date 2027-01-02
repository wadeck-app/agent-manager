import type { ReactNode } from 'react';
import { Collapsible, Icon, Text } from '@wadeck-app/dsl-ui';
import { ExpandMark } from '#dsl-forks/ExpandMark.js';
import type { RowModel } from '../rows/rowModel.js';
import { TimeLabel } from './TimeLabel.js';
import { TooltipLines } from '../TooltipLines.js';

const TONE = { normal: 'default', muted: 'muted', error: 'danger' } as const;

/**
 * One row of the log: the clickable title line (chevron, icon, label, summary) with the time beside it, and the body under it.
 * A row with nothing to open is a static line with a faint chevron in the same slot, and its summary is shown whole (it wraps).
 */
export function RowHeader({ model, expandable, open, onToggle, now, body }: { model: RowModel; expandable: boolean; open: boolean; onToggle: () => void; now: number; body: ReactNode }) {
  // The summary is cut on a row that opens: the dsl-ui Text (truncate) keeps its Tooltip wrapper whether or not it is cut (dsl-ui 681+, which fixed React error 185 at ~1264 px, d8qhek0k)
  // and shows the whole text in it only while it is cut. A group already has the tooltip of its whole header (one line per call): its Text carries none.
  const cutSummary = <Text text={model.summary} mono tone="muted" truncate={expandable} tooltip={expandable && model.tooltip !== undefined ? false : undefined} />;
  const header = (
    <>
      <Icon name={model.icon} size="sm" />
      <Text text={model.label} size="sm" weight="medium" tone={TONE[model.tone]} />
      {open ? null : cutSummary}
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
