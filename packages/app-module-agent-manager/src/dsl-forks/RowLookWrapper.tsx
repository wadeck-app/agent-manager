/**
 * @fork
 * @upstream RowLookWrapper
 * @lacks a presentational wrapper that uses display:contents to pass CSS variables through without affecting layout
 * @considered VerticalStack, HorizontalStack
 */

import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { rowLookVars, type RowLook } from '../commons/rowLookVars.js';

/** Puts the CSS variables of the row look (`look`, plain data) on a box-less element: the rows below read them. */
export function RowLookWrapper({ look, children }: { look: RowLook; children: ReactNode }) {
  const style = useMemo(() => rowLookVars(look) as CSSProperties, [look]);
  return (
    <div className="contents" data-row-look="" style={style}>
      {children}
    </div>
  );
}
