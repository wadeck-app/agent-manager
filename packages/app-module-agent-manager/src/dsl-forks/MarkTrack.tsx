/**
 * @fork
 * @upstream MarkTrack
 * @lacks a thin vertical track that hands its element to the caller and takes marks placed by pixel or percent (the gutter and the error stripe of an editor), with pointer handlers on the track itself; VerticalStack places children by flow only
 * @considered VerticalStack, ScrollArea
 */
import type { MouseEvent, ReactNode, RefObject } from 'react';

export interface MarkTrackProps {
  /** Receives the track element: the caller measures it to place the marks. */
  trackRef: RefObject<HTMLDivElement | null>;
  /** `gutter`: a column left of the log with a rule on its right. `stripe`: a thinner ruler right of the log with a rule on its left. */
  kind: 'gutter' | 'stripe';
  ariaLabel: string;
  /** Pointer handlers of the whole track (the stripe: the tick under the pointer). Absent: the track only holds its marks. */
  onTrackClick?: (event: MouseEvent<HTMLDivElement>) => void;
  onTrackMove?: (event: MouseEvent<HTMLDivElement>) => void;
  onTrackLeave?: () => void;
  children: ReactNode;
}

const KIND_CLASS = {
  gutter: 'w-8 border-r border-border',
  stripe: 'w-3 border-l border-border',
};

export function MarkTrack({ trackRef, kind, ariaLabel, onTrackClick, onTrackMove, onTrackLeave, children }: MarkTrackProps) {
  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={ariaLabel}
      data-mark-track={kind}
      onClick={onTrackClick}
      onMouseMove={onTrackMove}
      onMouseLeave={onTrackLeave}
      className={`relative min-h-0 flex-1 shrink-0 self-stretch overflow-hidden bg-surface ${KIND_CLASS[kind]}`}
    >
      {children}
    </div>
  );
}
