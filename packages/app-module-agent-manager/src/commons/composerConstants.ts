// Shared constants for the composer and its forks.

// Height of ONE line of the field: the line of the text size plus the 0.75rem of padding, never below the hit size of the scale. The textarea grows from it
// with the density (s: 36, m: 36, ml: 38, l: 40 px), whereas the icon buttons are a fixed 36 px: each button sits in a slot of exactly this height (COMPOSER_SLOT),
// so with one line it is centred (equal space above and below), with several lines the slot, hence the button, stays at the bottom of the box (items-end).
export const COMPOSER_ONE_LINE = 'min-h-[max(var(--am-hit),calc(var(--am-lh-base)_+_0.75rem))]';

/** Holds one button of the row: as tall as one line of the field, the button centred in it. */
export const COMPOSER_SLOT = `flex shrink-0 items-center ${COMPOSER_ONE_LINE}`;

export const COMPOSER_TEXTAREA = `max-h-64 ${COMPOSER_ONE_LINE} min-w-0 flex-1 resize-none bg-transparent px-1 py-1.5 text-base text-content placeholder:text-muted focus:outline-none disabled:cursor-not-allowed disabled:opacity-60`;

// The spinner of the banner of an action in flight.
export const ACTION_SPINNER = 'mt-0.5 h-am-icon-sm w-am-icon-sm shrink-0 animate-spin motion-reduce:animate-none';

/** Height of the field in pixels: 8 lines of 20 px plus padding. Beyond it the field scrolls. */
export const MAX_FIELD_PX = 172;
