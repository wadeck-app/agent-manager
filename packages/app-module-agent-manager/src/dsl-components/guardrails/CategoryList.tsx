import { ButtonAction } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { CopyButton } from '../detail/log/CopyButton.js';
import { bypassCommand } from '../logic/guardrails.js';
import type { SessionBlocksDto } from '../shared.js';
import { CELL_CATEGORIES } from './ShowMoreToggle.js';

/** The categories of a session: the first three, then "+K more" that opens the cell. */
export function CategoryList({ blocks }: { blocks: SessionBlocksDto['blocks'] }) {
  const [open, setOpen] = useState(false);
  const hidden = blocks.length - CELL_CATEGORIES;
  const shown = open ? blocks : blocks.slice(0, CELL_CATEGORIES);
  return (
    <div className="flex flex-col gap-0.5">
      <ul aria-label="Categories" className="flex flex-col gap-0.5">
        {shown.map((block) => (
          <li key={block.category} className="flex items-center gap-1">
            <span className="tabular-nums font-medium">{block.count}</span>
            <span>on {block.category}</span>
            <CopyButton text={bypassCommand(block.category)} label={`Copy ${bypassCommand(block.category)} (run it in that session yourself)`} />
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <span className="self-start">
          <ButtonAction variant="link" underline="always" size="xs" ariaExpanded={open} onClick={() => setOpen(!open)} label={open ? 'Show fewer' : `+${hidden} more`} />
        </span>
      ) : null}
    </div>
  );
}
