import { ChipButton, HorizontalStack, VerticalStack, Text } from '@wadeck-app/dsl-ui';
import { GROUP_COLORS, type GroupColor } from '../shared.js';
import { GROUP_LOOK } from '../ui/groupLook.js';
import { GroupSwatchesFork, type GroupSwatchesOption } from '../../dsl-forks/GroupSwatchesFork.js';
import { isGroupColor } from '../../commons/groups.js';

/** A row of color choices (a radio group) with a "no color" first.
 * Uses ChipButton for color options, but null/"gray" need native rendering via fork.
 */
export function GroupSwatches({ label, value, onPick }: { label: string; value: GroupColor | null; onPick: (color: GroupColor | null) => void }) {
  // Collect null and gray options for the fork
  const nativeOptions: GroupSwatchesOption[] = [];
  nativeOptions.push({
    value: null,
    label: 'No color',
    classNames: 'bg-border',
  });

  // Find gray in GROUP_COLORS and add it
  const grayIndex = GROUP_COLORS.indexOf('gray' as GroupColor);
  if (grayIndex !== -1) {
    const grayLook = GROUP_LOOK.gray;
    nativeOptions.push({
      value: 'gray',
      label: grayLook.label,
      classNames: grayLook.dot,
    });
  }

  const coloredChips = GROUP_COLORS.filter((color) => color !== 'gray');

  return (
    <VerticalStack gap="gap-1">
      <Text text={label} size="xs" weight="medium" tone="muted" />
      <HorizontalStack gap="gap-1" wrap>
        <GroupSwatchesFork options={nativeOptions} value={value} onPick={(value) => onPick(value === null ? null : (isGroupColor(value) ? value : null))} />
        {coloredChips.map((color) => {
          const look = GROUP_LOOK[color];
          const chipColor = color as 'blue' | 'green' | 'yellow' | 'orange' | 'red' | 'purple' | 'cyan';
          return (
            <ChipButton
              key={color}
              active={color === value}
              onClick={() => onPick(color)}
              color={chipColor}
              shape="square"
            >
              {look.label}
            </ChipButton>
          );
        })}
      </HorizontalStack>
    </VerticalStack>
  );
}
