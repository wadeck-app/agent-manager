import { useEffect, useState, type RefObject } from 'react';

/** Where the row of one message is, for the marks of the scrollbar. */
export interface RowMark {
  key: string;
  /** 0 to 1: where the row sits in the whole loaded log. */
  fraction: number;
}

export interface Geometry {
  marks: RowMark[];
  /** The part of the log on screen, as fractions of the whole log; undefined while the log has no height. */
  viewport: { top: number; height: number } | undefined;
  /** Messages of the list whose row is not drawn (older than the loaded part, hidden by a filter). */
  missing: number;
  /** Height of the track in px (0 without a layout): the merge of close marks is in px. */
  trackHeight: number;
}

const EMPTY: Geometry = { marks: [], viewport: undefined, missing: 0, trackHeight: 0 };

function measure(track: HTMLElement, keys: readonly string[]): Geometry {
  const scroller = track.closest('[data-agent-detail]')?.querySelector<HTMLElement>('[role="log"]');
  if (scroller === null || scroller === undefined) {
    return { ...EMPTY, missing: keys.length, trackHeight: track.clientHeight };
  }
  const rowElements = Array.from(scroller.querySelectorAll<HTMLElement>('[data-row-key]'));
  const byKey = new Map(rowElements.map((element, index) => [element.dataset['rowKey'] ?? '', { element, index }]));
  const laidOut = scroller.scrollHeight > 0;
  const marks: RowMark[] = [];
  for (const key of keys) {
    const found = byKey.get(key);
    if (found === undefined) {
      continue;
    }
    // Without a layout (a test, a hidden pane) the place is the order of the rows: never a division by zero.
    const fraction = laidOut ? found.element.offsetTop / scroller.scrollHeight : found.index / Math.max(1, rowElements.length - 1);
    marks.push({ key, fraction: Math.min(1, Math.max(0, fraction)) });
  }
  const viewport = laidOut ? { top: Math.min(1, scroller.scrollTop / scroller.scrollHeight), height: Math.min(1, scroller.clientHeight / scroller.scrollHeight) } : undefined;
  return { marks, viewport, missing: keys.length - marks.length, trackHeight: track.clientHeight };
}

/**
 * Where the rows of the given messages are inside the log of the open pane, measured from the DOM (the rows carry `data-row-key`): on every change of the
 * list, every scroll and every resize. Re-measured on the next animation frame, never more than once per frame; nothing is measured while `enabled` is false.
 */
export function useRowGeometry(trackRef: RefObject<HTMLElement | null>, keys: readonly string[], enabled: boolean): Geometry {
  const [geometry, setGeometry] = useState<Geometry>(EMPTY);
  const signature = keys.join('|');
  useEffect(() => {
    const track = trackRef.current;
    if (!enabled || track === null) {
      return;
    }
    const scroller = track.closest('[data-agent-detail]')?.querySelector<HTMLElement>('[role="log"]') ?? null;
    let frame = 0;
    const update = (): void => {
      frame = 0;
      const next = measure(track, keys);
      setGeometry((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    };
    const schedule = (): void => {
      if (frame === 0) {
        frame = window.requestAnimationFrame(update);
      }
    };
    update();
    scroller?.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : undefined;
    if (scroller !== null) {
      observer?.observe(scroller);
      if (scroller.firstElementChild !== null) {
        observer?.observe(scroller.firstElementChild);
      }
    }
    return () => {
      scroller?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer?.disconnect();
      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
    };
    // The keys are compared by value (their signature): a new array with the same keys does not measure again.
  }, [trackRef, signature, enabled]);
  return geometry;
}
