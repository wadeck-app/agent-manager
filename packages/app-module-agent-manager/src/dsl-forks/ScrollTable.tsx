import { forwardRef, type ReactNode } from 'react';

/**
 * @fork
 * @upstream ScrollFadeTable
 * @lacks a scroll region with fade cues at both edges, focus ring, and minimum-width table (the region is focusable and named for keyboard scroll, with visible start/end fade indicators and a hint sentence)
 * @considered ScrollArea, DataTable
 */

const SCROLL_CUE_START = 'pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-border to-transparent';
const SCROLL_CUE_END = 'pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-border to-transparent';

export interface ScrollCue {
  start: boolean;
  end: boolean;
}

interface ScrollTableProps {
  label: string;
  cue: ScrollCue;
  onScroll: () => void;
  children: ReactNode;
}

export const ScrollTableFork = forwardRef<HTMLDivElement, ScrollTableProps>(
  function ScrollTableFork({ label, cue, onScroll, children }, ref) {
    const hidden = cue.start || cue.end;

    return (
      <div className="min-w-0">
        <div className="relative">
          <div
            ref={ref}
            role="region"
            tabIndex={0}
            aria-label={`${label}, scrolls sideways`}
            onScroll={onScroll}
            className="relative overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          >
            <table aria-label={label} className="w-full min-w-[40rem] border-collapse">
              {children}
            </table>
          </div>
          {cue.start ? <div aria-hidden="true" data-scroll-cue="start" className={SCROLL_CUE_START} /> : null}
          {cue.end ? <div aria-hidden="true" data-scroll-cue="end" className={SCROLL_CUE_END} /> : null}
        </div>
        {hidden ? <p className="border-t border-border px-3 py-1 text-xs text-muted-tint">Scroll sideways to see all the columns.</p> : null}
      </div>
    );
  },
);
