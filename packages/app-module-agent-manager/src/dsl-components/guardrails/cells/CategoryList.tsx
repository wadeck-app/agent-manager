import { ButtonAction, CopyButton, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { bypassCommand } from '@/dsl-components/logic/guardrails.js';
import type { SessionBlocksDto } from '@/dsl-components/shared.js';
import { CELL_CATEGORIES } from '../ShowMoreToggle.js';

/** The categories of a session: the first three, then "+K more" that opens the cell. */
export function CategoryList({ blocks }: { blocks: SessionBlocksDto['blocks'] }) {
  const [open, setOpen] = useState(false);
  const hidden = blocks.length - CELL_CATEGORIES;
  const shown = open ? blocks : blocks.slice(0, CELL_CATEGORIES);
  return (
    <VerticalStack gap="gap-0.5" align="items-start">
      <VerticalStack as="ul" ariaLabel="Categories" gap="gap-0.5">
        {shown.map((block) => (
          <HorizontalStack key={block.category} as="li" gap="gap-1" align="items-center">
            <Text text={String(block.count)} tabular weight="medium" />
            <Text text={`on ${block.category}`} />
            <CopyButton iconOnly text={bypassCommand(block.category)} label={`Copy ${bypassCommand(block.category)} (run it in that session yourself)`} />
          </HorizontalStack>
        ))}
      </VerticalStack>
      {hidden > 0 ? <ButtonAction variant="link" underline="always" size="xs" ariaExpanded={open} onClick={() => setOpen(!open)} label={open ? 'Show fewer' : `+${hidden} more`} /> : null}
    </VerticalStack>
  );
}
