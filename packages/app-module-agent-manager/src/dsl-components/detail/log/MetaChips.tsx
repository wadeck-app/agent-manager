import { HorizontalStack, Tooltip } from '@wadeck-app/dsl-ui';
import type { MetaChip } from '../../../commons/metaChipTypes.js';
import { MetaChipContent } from '../../../dsl-forks/MetaChipContent.js';

/**
 * The compact facts of a tool call or of a group (see toolChips.ts): tabular numbers, one image per chip whose name is the sentence (the signs and the
 * abbreviations are for the eye, `aria-label` and the tooltip say it in words).
 */
export function MetaChips({ chips }: { chips: readonly MetaChip[] }) {
  if (chips.length === 0) {
    return null;
  }
  return (
    <HorizontalStack gap="gap-1" data-meta-chips="">
      {chips.map((chip) => (
        <Tooltip key={chip.id} content={chip.label} describe={false}>
          <MetaChipContent chip={chip} />
        </Tooltip>
      ))}
    </HorizontalStack>
  );
}
