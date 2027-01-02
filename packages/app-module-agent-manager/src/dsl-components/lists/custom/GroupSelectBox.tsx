import { Checkbox } from '@wadeck-app/dsl-ui';
import { groupCheck } from '#dsl-components/logic/list/selection.js';
import { useSelection } from '../selection.js';

/**
 * The select-all box of a group header (a folder, a custom group): in the selection mode only, as the FIRST item of the header (the same x as the boxes of the
 * rows). Checked when every member is selected, indeterminate when some are. Nothing is drawn, and no room is kept, outside the mode.
 */
export function GroupSelectBox({ ids, name }: { ids: readonly string[]; name: string }) {
  const selection = useSelection();
  if (selection === null || !selection.mode) {
    return null;
  }
  const state = groupCheck(ids, selection.selected);
  return (
    <Checkbox
      isolate
      data-group-checkbox=""
      indeterminate={state === 'some'}
      tabIndex={-1}
      disabled={ids.length === 0}
      aria-label={`Select all ${ids.length === 1 ? '1 session' : `${ids.length} sessions`} of ${name}`}
      checked={state === 'all'}
      onChange={() => selection.setMany(ids, state !== 'all')}
    />
  );
}
