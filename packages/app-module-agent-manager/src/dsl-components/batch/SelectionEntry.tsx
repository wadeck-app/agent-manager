import { IconButton, Tooltip } from '@wadeck-app/dsl-ui';
import { ListChecks } from 'lucide-react';
import { useSelection } from '../lists/selection.js';
import { SelectAllBox } from './SelectAllBox.js';

const MODE_NAME = 'Selection mode';

// The room of the Select all button (its wider label, "Select none", fits), kept free at every width while the mode is off, so that turning the mode on moves nothing.
const SELECT_ALL_SLOT = 'inline-flex min-w-[calc(var(--am-fs-xs)*9.5)]';
// Narrow screen: Select all is an icon-only button (icon-xs = 22 px on dsl-ui 447 and later, 20 px before) and its slot is reserved at that width, so the one-row header never wraps into two rows when the mode turns on (the wrap pushed the list footer down by 33 px).
const SELECT_ALL_SLOT_COMPACT = 'inline-flex min-w-[1.375rem]';

/**
 * The entry point of the selection mode: ONE icon toggle (a list with checks) right after the "Agents" title, where the pointer already is when the user looks at
 * the list. It never moves and never changes meaning: pressed (the primary fill) while the mode is on, and a second click leaves the mode and clears the selection.
 * The "Select all" button appears to its right, in a slot that is reserved while the mode is off, so nothing else in the toolbar shifts. The toggle, the Escape key
 * and the clear button are the ways out.
 */
export function SelectionEntry({ ids, compact = false }: { ids: readonly string[]; /** Narrow screen: Select all is an icon-only button in a reserved icon-sized slot. */ compact?: boolean }) {
  const selection = useSelection();
  if (selection === null) {
    return null;
  }
  const on = selection.mode;
  return (
    <span className="inline-flex items-center gap-2">
      <Tooltip content={on ? 'Leave the selection mode (Escape)' : 'Select several agents'}>
        <span data-selection-entry="icon" className="inline-flex">
          <IconButton size="icon-xs" variant={on ? 'primary' : 'ghost'} aria-label={MODE_NAME} aria-pressed={on} onClick={() => selection.setMode(!on)} icon={<ListChecks aria-hidden="true" className="h-4 w-4" />} />
        </span>
      </Tooltip>
      <span data-select-all-slot="" className={compact ? SELECT_ALL_SLOT_COMPACT : SELECT_ALL_SLOT}>
        {on ? <SelectAllBox ids={ids} iconOnly={compact} /> : null}
      </span>
    </span>
  );
}
