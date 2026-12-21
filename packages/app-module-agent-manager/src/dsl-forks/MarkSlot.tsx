/**
 * @fork
 * @upstream MarkSlot
 * @lacks an absolutely placed mark inside a track, by a CSS length for its top and optionally its height (a gutter icon on a row, a stripe tick, the band of the visible part); no dsl-ui layout takes an offset
 * @considered VerticalStack
 */
import type { ReactNode } from 'react';

export interface MarkSlotProps {
  /** Distance from the top of the track, as a CSS length ("12px", "30%"). */
  top: string;
  /** Height as a CSS length; absent: the height of the content. */
  height?: string;
  /** `tick`: a thin bar across the track. `band`: a soft area (the part of the log on screen). `icon`: the content, centred. */
  look: 'tick' | 'band' | 'icon';
  /** The key of the message the mark stands for. */
  markKey?: string;
  /**
   * Makes the mark a click target of its own (a tick over a scrollbar, where the track must stay out of the pointer's way): it takes the pointer (inline
   * `pointer-events: auto`), is a little taller than it is drawn to be easy to hit, and is centred on `top`. Only for `tick`.
   */
  onPick?: () => void;
  children?: ReactNode;
}

const LOOK_CLASS = {
  tick: 'inset-x-0 h-0.5 bg-primary',
  band: 'inset-x-0 bg-muted-bg opacity-70',
  icon: 'inset-x-0 flex justify-center',
};

export function MarkSlot({ top, height, look, markKey, onPick, children }: MarkSlotProps) {
  if (onPick !== undefined && look === 'tick') {
    return (
      <div data-mark-key={markKey} data-mark-look={look} onClick={onPick} style={{ top, pointerEvents: 'auto' }} className="absolute inset-x-0 flex h-1.5 -translate-y-1/2 cursor-pointer items-center">
        <div className="h-0.5 w-full bg-primary" />
      </div>
    );
  }
  return (
    <div data-mark-key={markKey} data-mark-look={look} style={{ top, ...(height === undefined ? {} : { height }) }} className={`absolute ${LOOK_CLASS[look]}`}>
      {children}
    </div>
  );
}
