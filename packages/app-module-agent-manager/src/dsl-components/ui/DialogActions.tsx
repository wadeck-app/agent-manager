import { DialogFooter } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';

/** The button row of a dialog (the base DialogFooter): it sticks to the bottom of the scrolling body, so the buttons never fall below the fold (audit D10). */
export function DialogActions({ children }: { children: ReactNode }) {
  // -bottom-4, not bottom-0: the sticky offset counts from the content box of the body (which has 16 px of vertical padding, 24 px horizontal: the library Dialog body is px-6 py-4), so bottom-0 pulled the row 16 px up over the last line of a dialog that does not scroll (seen on the Thread dialog's folder line).
  // border-border: the base footer sets `border-t` with no colour, which falls back to the browser default (a bright hairline in dark mode); the header of a dialog uses this token.
  return <DialogFooter className={FOOTER_CLASS}>{children}</DialogFooter>;
}

// flex-wrap: the base footer is a right-aligned row that cannot wrap, so three buttons with long labels (the adoption of a process in another terminal) were cut on the left edge of a 390 px dialog.
const FOOTER_CLASS = 'sticky -bottom-4 z-10 -mx-6 -mb-4 flex-wrap border-border bg-surface px-6 pb-3';
