/**
 * @fork
 * @upstream CompactChip
 * @lacks dsl-ui lacks a compact inline chip with custom semantic color tokens per part (text-hue-green, text-hue-red, text-warning-text) and custom badge styling
 * @considered Badge, ChipButton
 */

import type { MetaChip } from '../commons/metaChipTypes.js';

/** Colour carries one meaning each: lines added, lines removed, a failure, something to look at. Every other chip is the muted text colour. */
const TONE_CLASS: Record<string, string> = {
  add: 'text-hue-green',
  remove: 'text-hue-red',
  fail: 'text-hue-red',
  warn: 'text-warning-text',
};

const CHIP_CLASS = 'inline-flex items-center gap-1 whitespace-nowrap rounded bg-muted-bg px-1 text-am-xs tabular-nums text-muted-tint';

export interface MetaChipContentProps {
  chip: MetaChip;
}

export function MetaChipContent({ chip }: MetaChipContentProps) {
  return (
    <span role="img" aria-label={chip.label} data-chip={chip.id} className={CHIP_CLASS}>
      {chip.parts.map((part, index) => (
        <span key={index} aria-hidden="true" className={part.tone === undefined ? undefined : TONE_CLASS[part.tone]}>
          {part.text}
        </span>
      ))}
    </span>
  );
}
