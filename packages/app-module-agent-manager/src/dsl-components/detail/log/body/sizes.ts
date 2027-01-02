/** One source for the sizes of the log: icons and text of every style use these, so a change is one edit. */
/** Output of a tool call shown at first, before "Show more". */
export const OUTPUT_CAP_CHARS = 1200;
export const OUTPUT_CAP_LINES = 14;
/** Distance (px) from the bottom under which the user counts as "at the bottom". */
export const BOTTOM_SLACK_PX = 24;
/** Distance (px) from the top under which older entries are loaded while scrolling up. */
export const TOP_LOAD_PX = 80;
/** Entries per answer. */
export const PAGE_LIMIT = 100;
/** Entries per page while searching back for a call (the largest the route allows): fewer requests. */
export const LOCATE_PAGE_LIMIT = 500;
/** Most pages one search for a call loads before it stops and offers to go on (about 20 000 entries). */
export const LOCATE_MAX_PAGES = 40;
export const POLL_MS = 2000;
