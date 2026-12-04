import { ButtonAction } from '@wadeck-app/dsl-ui';

/** Rows shown before the "Show N more" toggle of a long list of the Guardrails page. */
export const PAGE_ROWS = 20;
/** Categories listed in a session cell before "+K more". */
export const CELL_CATEGORIES = 3;

/** The link toggle of a long list: says how many items are hidden, and offers to fold back. */
export function ShowMoreToggle({ hidden, open, onToggle, noun, size = 'xs' }: { hidden: number; open: boolean; onToggle: () => void; noun: string; size?: 'xs' | 'sm' }) {
  if (hidden <= 0 && !open) {
    return null;
  }
  return (
    <ButtonAction
      variant="link"
      underline="always"
      size={size}
      ariaExpanded={open}
      onClick={onToggle}
      label={open ? `Show fewer ${noun}` : `Show ${hidden} more ${noun}`}
    />
  );
}
