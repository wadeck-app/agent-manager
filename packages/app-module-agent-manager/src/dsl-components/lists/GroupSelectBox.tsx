import { groupCheck } from '../logic/selection.js';
import { useSelection } from './selection.js';
import { GroupSelectBoxFork } from '../../dsl-forks/GroupSelectBoxFork.js';

/**
 * The select-all box of a group header (a folder, a custom group): in the selection mode only, as the FIRST item of the header (the same x as the boxes of the
 * rows). Checked when every member is selected, indeterminate when some are. Nothing is drawn, and no room is kept, outside the mode.
 */
export function GroupSelectBox({ ids, name, className = '' }: { ids: readonly string[]; name: string; className?: string }) {
  const selection = useSelection();
  if (selection === null || !selection.mode) {
    return null;
  }
  const state = groupCheck(ids, selection.selected);
  return (
    <GroupSelectBoxFork
      indeterminate={state === 'some'}
      disabled={ids.length === 0}
      ariaLabel={`Select all ${ids.length === 1 ? '1 session' : `${ids.length} sessions`} of ${name}`}
      checked={state === 'all'}
      onChange={() => selection.setMany(ids, state !== 'all')}
    />
  );
}
