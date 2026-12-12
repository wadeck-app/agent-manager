/**
 * @fork
 * @upstream ScrollAreaRef
 * @lacks a horizontal scroll region that hands its element to the caller, who sets scrollLeft to bring the newest column into view; ScrollArea takes no ref
 * @considered ScrollArea, ScrollFadeTable, HorizontalStack
 */
import type { ReactNode, RefObject } from 'react';

export interface HorizontalScrollerProps {
  /** Receives the scrollable element (the caller reads scrollWidth and sets scrollLeft). */
  elementRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}

export function HorizontalScroller({ elementRef, children }: HorizontalScrollerProps) {
  return (
    <div ref={elementRef} className="min-w-0 overflow-x-auto overflow-y-hidden">
      {children}
    </div>
  );
}
