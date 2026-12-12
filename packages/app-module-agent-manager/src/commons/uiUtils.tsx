import { forwardRef, type ComponentProps } from 'react';

/** The focus ring of the module's own interactive elements (rows, disclosure toggles, inline links): one source. Base buttons carry their own. */
export const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

/** The magnifier of a search field: absolutely placed at the left of the input (give the input a left padding of about 28 px). */
export const SEARCH_ICON = 'pointer-events-none absolute left-2 top-1/2 h-am-icon-sm w-am-icon-sm -translate-y-1/2 text-muted';

/** The geometry of a text field of the folder pickers (the path field and the search field): ONE height and text size, so that the two never differ. */
export const FIELD_BOX = 'h-10 w-full rounded border border-border bg-surface text-sm text-content';

/** The scrolling box every picker draws its list in: a fixed height, so that switching variants (or opening a folder) never moves the rest of the dialog. */
export const PICKER_PANEL = 'h-72 overflow-auto rounded border border-border bg-surface';

/** A row of a list: one geometry for every variant (the height follows the density setting). */
export const PICKER_ROW = `flex min-h-am-row w-full items-center gap-1.5 px-2 py-0.5 text-left text-sm text-content hover:bg-muted-bg ${FOCUS_RING}`;
export const PICKER_ROW_SELECTED = 'bg-primary-light';

/** The trigger fills its container (a list row, a path button): the wrapper fills it too and may shrink under its content. */
export const TIP_FILL = '!flex flex-[1_1_100%] min-w-0 max-w-full';

/** The trigger truncates (a name, a path): the wrapper may shrink under its content instead of pushing the line wider. */
export const TIP_FIT = 'min-w-0 max-w-full';

// ComponentProps (not InputHTMLAttributes) so that the React 19 `ref` prop passes through.
export type BareInputProps = ComponentProps<'input'>;

/**
 * The module's one bare text input element. Checked against dsl-ui 2026.11.28-407, none of its fields can replace these inputs:
 * - FieldText (`hideLabel`, `icon`) keeps the caller's `id` / `aria-*` now, but has no `ref` and no typed `data-*`, bakes `px-3 py-2|py-1`, `text-sm|text-xs`, `pl-9` with an icon and its own focus style
 *   (a caller class is appended, so a narrower or differently padded field cannot be set reliably), and wraps the input in its own label element.
 * - SearchBar has `width`, `ariaLabel`, `ariaDescribedBy`, `inputRef`, `onKeyDown`, but no `aria-invalid`, no data attribute (the `/` shortcut finds the field by `data-agent-search`), no counter
 *   inside the field and no tooltip: the toolbar search needs all of them.
 * The caller gives the look (classes) and an accessible name. A field with a visible label is a FieldText.
 */
export const BareInput = forwardRef<HTMLInputElement, BareInputProps>(function BareInput({ type = 'text', ...rest }, ref) {
  return (
    // The single exemption of the module for text inputs, see the doc above.
    // violations-suppress: react/no-raw-input the bare compact input of the module, see the doc above
    // @formatter:off
    <input ref={ref} {...rest} type={type} />
    // @formatter:on
  );
});
