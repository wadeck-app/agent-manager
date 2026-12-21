/**
 * The left inset of the list: 8 px of margin and 8 px of padding. The ONE source of the x where a row starts its content, so the selection box of a row, of a group header
 * and of a folder header share a column (the header boxes and the rows use it, never a number of their own).
 */
export const LIST_LEFT_INSET = 'ml-2 pl-2';

/** The classes of every Herdr row box (research/ui-audit.md, "Herdr values"): 30 px, 8 px rounded, the list's 8 px side padding as a margin, 8 px inside on the left and 2 px on the right (the state column is 26 px wide). */
export const HERDR_ROW_BOX = `mr-2 ${LIST_LEFT_INSET} h-[30px] rounded-lg py-0 pr-0.5`;

/** The inset rounded box of a multi-line row (Groups, Inbox): the margin and radius of the Tree rows, the height grows with the lines. */
export const HERDR_ROW_BOX_MULTILINE = 'mx-2 rounded-lg px-2';

/**
 * The surface color under a row with a state tint that sits on the colored body of a custom group. The state tints are translucent (a mix of a hue and
 * transparent): over a cyan body, red turns to a muddy grey. The underlay is a pseudo element behind the row (the group body is an isolated stacking context), so
 * the tint is drawn over the plain surface, as in the other lists, and the row stands out of the body like a card. Classes written in full (QA3 R11).
 */
export const STATE_TINT_UNDERLAY = "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-lg before:bg-surface before:content-['']";
