import { HorizontalStack, IconButton, Tooltip } from '@wadeck-app/dsl-ui';
import { useSelection } from '#dsl-components/lists/selection.js';
import { SelectAllBox } from './SelectAllBox.js';
import { SelectAllSlotFork } from '#dsl-forks/SelectAllSlotFork.js';

const MODE_NAME = 'Selection mode';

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
    <HorizontalStack gap="gap-2" align="items-center" as="span">
      <Tooltip content={on ? 'Leave the selection mode (Escape)' : 'Select several agents'}>
        <HorizontalStack gap="gap-0" as="span" data-selection-entry="icon">
          <IconButton size="icon-xs" variant={on ? 'primary' : 'ghost'} aria-label={MODE_NAME} aria-pressed={on} onClick={() => selection.setMode(!on)} icon="list-checks" />
        </HorizontalStack>
      </Tooltip>
      <SelectAllSlotFork compact={compact}>
        {on ? <SelectAllBox ids={ids} iconOnly={compact} /> : null}
      </SelectAllSlotFork>
    </HorizontalStack>
  );
}
