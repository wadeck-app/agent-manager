import { Checkbox, Tooltip } from '@wadeck-app/dsl-ui';
import { visibleSessionIds } from '#dsl-components/workspace/state/usePageShortcuts.js';
import { useSelection } from '../selection.js';

/**
 * The checkbox of a row, in the selection mode only (nothing is drawn, and no room is kept, otherwise): the first item of the row, at its left edge, so that
 * the boxes of every row and of every group header are one column. It stays out of the tab order like the other buttons of a row: the row is the tab stop,
 * X toggles it from the keyboard. Its vertical place (the middle of the row, or its first line for a row of several lines) comes from the row line.
 */
export function RowCheckbox({ id, name, greyReason }: { id: string; name: string; /** The row cannot be ticked (an agent of another machine): the box stays in its column, grey, and says why. */ greyReason?: string }) {
  const selection = useSelection();
  if (selection === null || !selection.mode) {
    return null;
  }
  if (greyReason !== undefined) {
    return (
      <Tooltip content={greyReason} side="right">
        <Checkbox data-row-checkbox="" tabIndex={-1} disabled checked={false} aria-label={`Select ${name} (not available: ${greyReason})`} onChange={() => undefined} />
      </Tooltip>
    );
  }
  const checked = selection.isSelected(id);
  return (
    <Checkbox
      data-row-checkbox=""
      tabIndex={-1}
      aria-label={`Select ${name}`}
      checked={checked}
      // A click on the box is not a click on the row (which would open the agent or select the row).
      onClick={(event) => event.stopPropagation()}
      // A shift click extends the range from the last ticked row, like a shift click on the row; others toggle. React fires onChange even when the click
      // was cancelled, so the shift key is read here, from the click that caused the change, and nothing else may toggle.
      onChange={(event) => {
        if ((event.nativeEvent as MouseEvent).shiftKey === true) {
          selection.selectRange(id, visibleSessionIds());
        } else {
          selection.toggle(id);
        }
      }}
    />
  );
}
