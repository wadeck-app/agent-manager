/**
 * @fork
 * @upstream ScrollbarStrip
 * @lacks a strip laid over the scrollbar of a scroll area, the width of that scrollbar, that lets the pointer through (so the scrollbar still drags) except on its marks, plus a corner slot for a state; no dsl-ui layout overlays a sibling with a pointer-events switch
 * @considered VerticalStack, ScrollArea
 */
import type { ReactNode, RefObject } from 'react';

export interface ScrollbarStripProps {
  /** Receives the strip element: the caller measures it to place the marks. */
  trackRef: RefObject<HTMLDivElement | null>;
  ariaLabel: string;
  /** What the strip says about itself (shortcuts), read by a screen reader. */
  description: string;
  /** The marks (`MarkSlot`s, a tick takes the pointer, the band does not). */
  children: ReactNode;
}

/**
 * Over the right edge of the scroll area, inset like the track of the global scrollbar (0.75rem at both ends), as wide as it (0.5rem). The module does not
 * style the scrollbar: it only sits over it. The strip itself lets the pointer through.
 */
export function ScrollbarStrip({ trackRef, ariaLabel, description, children }: ScrollbarStripProps) {
  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={ariaLabel}
      aria-description={description}
      data-mark-track="scrollbar"
      style={{ pointerEvents: 'none' }}
      className="absolute inset-y-3 right-0 z-10 w-2"
    >
      {children}
    </div>
  );
}
