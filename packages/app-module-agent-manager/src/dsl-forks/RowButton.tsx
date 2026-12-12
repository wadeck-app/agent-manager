/**
 * @fork
 * @upstream RowButton
 * @lacks a bare button that holds several children, takes role, aria-expanded, aria-checked and data-* attributes, and has the geometry of a full-width row or a disclosure header; ButtonAction has no children and no role
 * @considered ButtonAction, IconButton, ChipButton, ListRow
 */
import type { ButtonHTMLAttributes } from 'react';
import { FOCUS_RING } from '../commons/uiUtils.js';

export type RowButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

/** The module's one bare button: `type="button"` and the focus ring, no look (the caller gives the layout classes). */
export function RowButton({ className = '', type = 'button', ...rest }: RowButtonProps) {
  return (
    // violations-suppress: react/no-raw-button the bare row button of the module, see the fork header
    <button {...rest} type={type} className={`${FOCUS_RING} ${className}`.trim()} />
  );
}
