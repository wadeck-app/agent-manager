/** The focus ring of the module's own interactive elements (rows, disclosure toggles, inline links): one source. Base buttons carry their own. */
export const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

/** The magnifier of a search field: absolutely placed at the left of the input (give the input a left padding of about 28 px). */
export const SEARCH_ICON = 'pointer-events-none absolute left-2 top-1/2 h-am-icon-sm w-am-icon-sm -translate-y-1/2 text-muted';

/** The geometry of a text field of the folder pickers (the path field and the search field): ONE height and text size, so that the two never differ. */
export const FIELD_BOX = 'h-10 w-full rounded border border-border bg-surface text-am-sm text-content';

/** The scrolling box every picker draws its list in: a fixed height, so that switching variants (or opening a folder) never moves the rest of the dialog. */
export const PICKER_PANEL = 'h-72 overflow-auto rounded border border-border bg-surface';

/** A row of a list: one geometry for every variant (the height follows the density setting). */
export const PICKER_ROW = `flex min-h-am-row w-full items-center gap-1.5 px-2 py-0.5 text-left text-am-sm text-content hover:bg-muted-bg ${FOCUS_RING}`;
export const PICKER_ROW_SELECTED = 'bg-primary-light';

/** The trigger fills its container (a list row, a path button): the wrapper fills it too and may shrink under its content. */
export const TIP_FILL = '!flex flex-[1_1_100%] min-w-0 max-w-full';

/** The trigger truncates (a name, a path): the wrapper may shrink under its content instead of pushing the line wider. */
export const TIP_FIT = 'min-w-0 max-w-full';

