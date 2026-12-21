import { LIST_LEFT_INSET } from './herdrRowClasses.js';
import type { GroupHeaderVariant } from './variants.js';
import type { AgentState } from './api.js';

/** The border colour of the left edge of each state (a state group of the Groups mode, its heading): one source, also read by `STATE_LOOK`. */
export const STATE_EDGE: Record<AgentState, string> = {
  'needs-you': 'border-hue-red',
  done: 'border-hue-blue',
  working: 'border-hue-yellow',
  idle: 'border-muted',
  other: 'border-hue-orange',
  ended: 'border-muted',
};

/** The border colour of the left edge of a state group (the Groups mode), the colour of its heading. */
export const GROUP_STATE_EDGE: Record<'pinned' | AgentState, string> = { pinned: 'border-muted', ...STATE_EDGE };

/**
 * The box of a header (every list): `herdr` is the Herdr panel header (a gap of 8 px above, 26 px high, 16 px from the left edge and 10 px from the right, so
 * its right column lines up with the state column of the rows); `bar` is a tinted bar with a 4 px coloured left edge; `pill` is as the Herdr box with a
 * taller line for the pill.
 */
export function groupHeaderBox(variant: GroupHeaderVariant, edge: string): string {
  switch (variant) {
    case 'herdr':
      return `mt-2 min-h-[26px] ${LIST_LEFT_INSET} pr-2.5`;
    case 'bar':
      // The 4 px edge and 12 px of padding make the same 16 px as LIST_LEFT_INSET.
      return `mt-2 min-h-[34px] border-l-4 ${edge} bg-muted-bg pl-3 pr-2.5`;
    case 'pill':
      return `mt-2 min-h-[34px] ${LIST_LEFT_INSET} pr-2.5`;
    default:
      throw new Error(`groupHeaderBox: unhandled variant ${String(variant)}`);
  }
}

/** The count of a header, written after its name: 11 px grey (Herdr), a grey pill (bar), 12 px grey (pill). */
export function groupHeaderCount(variant: GroupHeaderVariant): string {
  switch (variant) {
    case 'herdr':
      return 'text-[11px] tabular-nums text-muted-tint';
    case 'bar':
      return 'rounded-full bg-surface px-1.5 py-0.5 text-xs tabular-nums text-muted-tint';
    case 'pill':
      return 'text-xs tabular-nums text-muted-tint';
    default:
      throw new Error(`groupHeaderCount: unhandled variant ${String(variant)}`);
  }
}

/** Extract dsl-ui tone from a Tailwind text color class, if possible. Otherwise undefined. */
export function extractToneFromClass(textClass: string): 'muted' | 'default' | undefined {
  if (textClass.includes('text-muted')) {
    return 'muted';
  }
  if (textClass.includes('text-content')) {
    return 'default';
  }
  // Other text-* classes (text-hue-*, text-danger, etc.) cannot be expressed as dsl-ui tones
  return undefined;
}
