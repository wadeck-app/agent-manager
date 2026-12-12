/**
 * @fork
 * @upstream RowLookWrapper
 * @lacks a presentational wrapper that uses display:contents to pass CSS variables through without affecting layout
 * @considered VerticalStack, HorizontalStack
 */

import type { CSSProperties, ReactNode } from 'react';

export function RowLookWrapper({ style, children }: { style: CSSProperties; children: ReactNode }) {
  return (
    <div className="contents" data-row-look="" style={style}>
      {children}
    </div>
  );
}
