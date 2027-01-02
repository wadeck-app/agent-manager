import { ColorPicker } from '@wadeck-app/dsl-ui';
import type { GroupColor } from '#dsl-components/shared.js';
import { GROUP_COLOR_OPTIONS, NO_GROUP_COLOR, pickedGroupColor } from '#dsl-components/ui/marks/groupLook.js';

/** A row of color choices (a radio group) with a "no color" first. */
export function GroupSwatches({ label, value, onPick }: { label: string; value: GroupColor | null; onPick: (color: GroupColor | null) => void }) {
  return <ColorPicker radio label={label} value={value ?? NO_GROUP_COLOR} options={GROUP_COLOR_OPTIONS} onChange={(picked) => onPick(pickedGroupColor(picked))} />;
}
