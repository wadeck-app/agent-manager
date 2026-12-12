/** Colour is for these meanings only: lines added, lines removed, a failure, something worth a look. */
export type ChipTone = 'add' | 'remove' | 'fail' | 'warn';

export interface ChipPart {
  text: string;
  tone?: ChipTone;
}

export interface MetaChip {
  id: string;
  /** The visible pieces (tabular numbers, colour only on the signs and failures). */
  parts: ChipPart[];
  /** The same in words: the accessible name and the tooltip. */
  label: string;
}
