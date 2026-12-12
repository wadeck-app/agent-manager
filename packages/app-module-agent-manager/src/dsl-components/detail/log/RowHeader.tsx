import type { RowModel } from './rowModel.js';
import { RowHeader as RowHeaderFork } from '../../../dsl-forks/detail/log/RowHeader.js';
import { TooltipLines } from './TooltipLines.js';

/** The clickable title line of a row. A row with nothing to open is a static line with a faint chevron in the same slot, and its summary is shown whole (it wraps). */
export function RowHeader({ model, expandable, open, onToggle }: { model: RowModel; expandable: boolean; open: boolean; onToggle: () => void }) {
  return (
    <RowHeaderFork
      expandable={expandable}
      open={open}
      onToggle={onToggle}
      tooltip={model.tooltip === undefined ? undefined : <TooltipLines text={model.tooltip} />}
      icon={model.icon}
      label={model.label}
      summary={model.summary}
      tone={model.tone}
      trailing={model.trailing}
    />
  );
}
