/**
 * @fork
 * @upstream ScrollbarCorner
 * @lacks a slot absolutely placed in the top corner of a scroll area, beside its scrollbar, that takes the pointer while the strip over the scrollbar does not; no dsl-ui layout takes an offset
 * @considered VerticalStack
 */
import type { ReactNode } from 'react';

/** A state of the marks (loading, error, empty) in the top corner of the log, next to the scrollbar: it takes the pointer for its tooltip. */
export function ScrollbarCorner({ children }: { children: ReactNode }) {
  return (
    <div style={{ pointerEvents: 'auto' }} className="absolute right-3 top-1 z-10">
      {children}
    </div>
  );
}
