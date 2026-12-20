// Shared constants for the composer and its forks.

// Height of ONE line of the field: the hit size (36 px, which is also the 24 px line plus the 0.75rem of padding). The icon buttons are a fixed 36 px: each button sits in a slot of exactly this height (COMPOSER_SLOT),
// so with one line it is centred (equal space above and below), with several lines the slot, hence the button, stays at the bottom of the box (items-end).
export const COMPOSER_ONE_LINE = 'min-h-am-hit';

/** Holds one button of the row: as tall as one line of the field, the button centred in it. */
export const COMPOSER_SLOT = `flex shrink-0 items-center ${COMPOSER_ONE_LINE}`;

// The spinner of the banner of an action in flight.
export const ACTION_SPINNER = 'mt-0.5 h-am-icon-sm w-am-icon-sm shrink-0 animate-spin motion-reduce:animate-none';
