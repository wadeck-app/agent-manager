import { STATE_LABEL, type AgentState } from '../states.js';
import { DEFAULT_ROW_LOOK } from './rowLook.js';
import { type RowLook } from '#commons/rowLookVars.js';

/*
 * The Herdr rows, close to the agents panel of Herdr (research/ui-audit.md): a light on the right that says
 * the state (shape and words, never the colour alone), and an optional tint of the whole row. Only data the page has: the state, the time in state, the folder,
 * the program.
 */

/** A tinted row sets a darker muted token on itself (commons/rowLookVars.ts `--am-muted-on-tint`, declared on the row wrapper), so the ghost buttons on it keep 4.5:1; written in full, a built class has no CSS rule. */
export const DARKER_MUTED = '[--color-muted:var(--am-muted-on-tint)]';

/** The hover of a row without tint: the host muted background, and the same darker muted token (the plain one gives 4.48 on it). */
export const HOVER_ROW = 'hover:bg-muted-bg hover:[--color-muted:var(--am-muted-on-tint)]';

export interface HerdrLight {
  /** dot: a filled dot. spinner: a turning arc. pill: a coloured pill with words. ring: an empty ring. icon: the page's own icon (a state Herdr has no light for). */
  kind: 'dot' | 'spinner' | 'pill' | 'ring' | 'icon';
  /** The words of the light, for a screen reader and the pill. */
  label: string;
}

export function herdrLight(state: AgentState): HerdrLight {
  switch (state) {
    case 'done':
      return { kind: 'dot', label: 'Finished, not seen yet' };
    case 'working':
      return { kind: 'spinner', label: STATE_LABEL.working };
    case 'needs-you':
      return { kind: 'pill', label: STATE_LABEL['needs-you'] };
    case 'idle':
      return { kind: 'ring', label: STATE_LABEL.idle };
    case 'other':
      return { kind: 'icon', label: STATE_LABEL.other };
    case 'ended':
      return { kind: 'icon', label: STATE_LABEL.ended };
    default:
      throw new Error(`herdrLight: unhandled state ${String(state)}`);
  }
}

/**
 * The background of a row by its state, the same in every list mode (Tree, Groups, Inbox, Custom): when it needs you, when the user flagged it, when it finished and
 * is unseen or is marked unread (undefined: no tint). The first that applies AND whose color is not "off" wins (needs you, flagged, unseen: the order of the Herdr
 * WAgents mod). The colors are the user's row look (logic/list/rowLook.ts: the CSS variables `--am-herdr-*-bg` set by lists/RowLookContext.tsx; the defaults are in
 * styles/agents.css). Classes are written in full: a class built at run time generates no CSS rule.
 */
export function stateTint(state: AgentState, flagged: boolean, unread = false, look: RowLook = DEFAULT_ROW_LOOK): string | undefined {
  if (state === 'needs-you' && look.needs !== 'off') {
    return `bg-[color:var(--am-herdr-needs-bg)] ${DARKER_MUTED}`;
  }
  // The order of the Herdr WAgents mod: needs you, then flagged, then the blue dot.
  if (flagged && look.flag !== 'off') {
    return `bg-[color:var(--am-herdr-flag-bg)] ${DARKER_MUTED}`;
  }
  // An idle agent the user marked unread counts as finished and unseen, as in the Custom mode (logic/list/customMode.ts).
  return (state === 'done' || (unread && state === 'idle')) && look.unread !== 'off' ? `bg-[color:var(--am-herdr-unseen-bg)] ${DARKER_MUTED}` : undefined;
}

/**
 * The background classes of a Herdr row (undefined: none): the open row has the open look of the row look (default: a gold outline and a
 * gold gradient, strong on the left and fading to the right; the state tint stays visible under it), any other row has the tint of its state.
 */
export function herdrTint(state: AgentState, selected: boolean, flagged = false, unread = false, look: RowLook = DEFAULT_ROW_LOOK): string | undefined {
  const tint = stateTint(state, flagged, unread, look);
  if (selected) {
    return `${tint ?? ''} ring-1 ring-inset ring-[color:var(--am-herdr-active-edge)] bg-[image:var(--am-herdr-active-bg)]`.trim();
  }
  return tint;
}

/**
 * The open and idle looks of a row of the multi-line lists (Groups, Inbox): the very look of the Tree rows (an inset rounded box, the gold outline when open, the
 * tint of the state otherwise), so that the three lists are one family of rows (QA finding Q7).
 */
export function herdrLook(state: AgentState, flagged: boolean, unread: boolean, look: RowLook = DEFAULT_ROW_LOOK): { selected: string; idle: string } {
  const idle = herdrTint(state, false, flagged, unread, look);
  return { selected: herdrTint(state, true, flagged, unread, look) ?? '', idle: idle === undefined ? HOVER_ROW : `${idle} hover:brightness-95` };
}

/**
 * A 1 px outline in the hue of the state tint, for a row that sits on the colored body of a custom group: the group color (cyan) and the unseen tint (blue) are two
 * soft backgrounds that look alike, the outline tells them apart (QA finding Q36). Classes written in full; undefined when the row has no state tint.
 */
export function stateRing(state: AgentState, flagged: boolean, unread = false, look: RowLook = DEFAULT_ROW_LOOK): string | undefined {
  if (state === 'needs-you' && look.needs !== 'off') {
    return 'ring-1 ring-inset ring-[color:var(--am-herdr-needs-ring)]';
  }
  if (flagged && look.flag !== 'off') {
    return 'ring-1 ring-inset ring-[color:var(--am-herdr-flag-ring)]';
  }
  return (state === 'done' || (unread && state === 'idle')) && look.unread !== 'off' ? 'ring-1 ring-inset ring-[color:var(--am-herdr-unseen-ring)]' : undefined;
}
