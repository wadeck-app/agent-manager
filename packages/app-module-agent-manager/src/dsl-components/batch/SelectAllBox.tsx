import { ButtonAction, IconButton, Tooltip } from '@wadeck-app/dsl-ui';
import { CheckCheck, ListX } from 'lucide-react';
import { useSelection } from '../lists/selection.js';
import { groupCheck } from '../logic/selection.js';

/**
 * Select all, in the toolbar, in the selection mode only: a labelled button, never a second checkbox next to the mode toggle (two boxes side by side read as
 * one control). It ticks every session the current list shows (a folded group included); when they are all ticked it says "Select none" and clears them. The
 * count of the selection is said by the batch popup.
 */
export function SelectAllBox({ ids, iconOnly = false }: { ids: readonly string[]; /** Narrow header: an icon-only button (the name stays as aria-label). */ iconOnly?: boolean }) {
  const selection = useSelection();
  if (selection === null || !selection.mode || ids.length === 0) {
    return null;
  }
  const all = groupCheck(ids, selection.selected) === 'all';
  const name = all ? 'Select none' : 'Select all';
  const icon = all ? <ListX aria-hidden="true" className="h-3.5 w-3.5" /> : <CheckCheck aria-hidden="true" className="h-3.5 w-3.5" />;
  const toggle = () => selection.setMany(ids, !all);
  return (
    <Tooltip content={all ? `Unselect the ${ids.length} listed sessions` : `Select the ${ids.length} listed sessions`}>
      <span data-select-all="" className="inline-flex">
        {iconOnly ? <IconButton size="icon-xs" variant="secondary" aria-label={name} onClick={toggle} icon={icon} /> : <ButtonAction variant="secondary" size="xs" icon={icon} label={name} onClick={toggle} />}
      </span>
    </Tooltip>
  );
}
