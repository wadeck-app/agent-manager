/**
 * @fork
 * @upstream ScrollLog
 * @lacks a scroll region that exposes a ref and onScroll callback with log role and aria attributes for infinite-scroll logs, plus absolute positioning for a bottom action button
 * @considered ScrollArea, LogPane
 */

import { forwardRef, type ReactNode, type UIEvent } from 'react';
import { FOCUS_RING } from '@/commons/uiUtils.js';

export interface ScrollLogProps {
  children: ReactNode;
  onScroll: (event: UIEvent<HTMLDivElement>) => void;
  ariaLabel: string;
  bottomButton?: ReactNode;
  /** Drawn in the box of the scroll area, over its right edge (the marks over the scrollbar). */
  overlay?: ReactNode;
}

export const ScrollLog = forwardRef<HTMLDivElement, ScrollLogProps>(({ children, onScroll, ariaLabel, bottomButton, overlay }, ref) => {
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={ref} onScroll={onScroll} role="log" aria-label={ariaLabel} aria-live="off" tabIndex={0} data-surface-level="2" className={`am-log-font absolute inset-0 flex flex-col overflow-y-auto px-4 py-3 ${FOCUS_RING}`}>
        {children}
      </div>
      {overlay}
      {bottomButton ? <div className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-lg">{bottomButton}</div> : null}
    </div>
  );
});

ScrollLog.displayName = 'ScrollLog';
