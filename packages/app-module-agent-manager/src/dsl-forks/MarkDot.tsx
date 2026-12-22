/**
 * @fork
 * @upstream MarkDot
 * @lacks a plain coloured dot that sits INLINE in the text of a tooltip row (so a clamped text still cuts with an ellipsis), coloured by a theme token class; the dsl-ui dots are block or flex items with their own variants, none takes a token class
 * @considered Badge, Icon, Tooltip
 */

// Inline, a little under the text height; the colour class comes from the caller (a theme token class written in full).
const DOT = 'mr-1.5 inline-block size-2 rounded-full align-baseline';

/** The dot of a tooltip row of the scrollbar marks: the colour of the mark the row talks about. */
export function MarkDot({ barClass }: { barClass: string }) {
  return <span aria-hidden className={`${DOT} ${barClass}`} />;
}
