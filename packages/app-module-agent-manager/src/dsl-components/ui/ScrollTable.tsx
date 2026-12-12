import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollTableFork, type ScrollCue } from '../../dsl-forks/ScrollTable.js';

export interface ScrollMetrics {
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
}

/** A rounding pixel is not hidden content: browsers report fractional widths as rounded integers. */
const SLACK_PX = 1;

/** Which sides of a horizontal scroller hide something. Pure, so the layout-free test environment can check it. */
export function scrollCue({ scrollLeft, clientWidth, scrollWidth }: ScrollMetrics): ScrollCue {
  const max = scrollWidth - clientWidth;
  if (max <= SLACK_PX) {
    return { start: false, end: false };
  }
  return { start: scrollLeft > SLACK_PX, end: scrollLeft < max - SLACK_PX };
}

/**
 * A table that scrolls sideways inside its block instead of stretching the page or squeezing its columns (a minimum width keeps every column readable), with
 * a visible cue: a fade on the side that hides columns and one sentence under the table. The scroll region is focusable and named, so the keyboard can
 * scroll it. The table stays a real `<table>` (the caller writes the head and the body).
 */
export function ScrollTable({ label, children }: { label: string; children: ReactNode }) {
  const region = useRef<HTMLDivElement>(null);
  const [cue, setCue] = useState<ScrollCue>({ start: false, end: false });
  const measure = useCallback(() => {
    const element = region.current;
    if (element === null) {
      return;
    }
    const next = scrollCue(element);
    // The same answer is not a new state: a poll that re-renders the rows every 5 s must not re-render this too.
    setCue((current) => (current.start === next.start && current.end === next.end ? current : next));
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    // The columns change with the rows (a longer name widens the table) and with the pane (the shell menu is resizable).
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    if (region.current !== null) {
      observer?.observe(region.current);
      if (region.current.firstElementChild !== null) {
        observer?.observe(region.current.firstElementChild);
      }
    }
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [measure]);
  return (
    <ScrollTableFork label={label} cue={cue} onScroll={measure} ref={region}>
      {children}
    </ScrollTableFork>
  );
}
