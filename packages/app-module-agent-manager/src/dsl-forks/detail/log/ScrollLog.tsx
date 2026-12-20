/**
 * @fork
 * @upstream ScrollLog
 * @lacks a scroll region that exposes a ref and onScroll callback with log role and aria attributes for infinite-scroll logs, plus absolute positioning for a bottom action button
 * @considered ScrollArea, LogPane
 */

import { forwardRef, type CSSProperties, type ReactNode, type UIEvent } from 'react';
import { LOG_REPOINT } from '@/commons/densityScale.js';
import { FOCUS_RING } from '@/commons/uiUtils.js';

// The type steps of the log: each page variable reads its log counterpart set on the document element (ui/useDensityVars.ts, defaults in the stylesheet).
const LOG_STYLE = { fontFamily: 'var(--am-log-font)', ...LOG_REPOINT } as CSSProperties;

export interface ScrollLogProps {
  children: ReactNode;
  onScroll: (event: UIEvent<HTMLDivElement>) => void;
  ariaLabel: string;
  bottomButton?: ReactNode;
}

export const ScrollLog = forwardRef<HTMLDivElement, ScrollLogProps>(({ children, onScroll, ariaLabel, bottomButton }, ref) => {
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={ref} onScroll={onScroll} role="log" aria-label={ariaLabel} aria-live="off" tabIndex={0} data-surface-level="2" style={LOG_STYLE} className={`am-log-font absolute inset-0 flex flex-col overflow-y-auto px-4 py-3 ${FOCUS_RING}`}>
        {children}
      </div>
      {bottomButton ? <div className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-lg">{bottomButton}</div> : null}
    </div>
  );
});

ScrollLog.displayName = 'ScrollLog';
