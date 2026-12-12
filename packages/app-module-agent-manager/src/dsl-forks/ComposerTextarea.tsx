/**
 * @fork
 * @upstream none
 * @lacks a drag-and-drop target around the whole composer row (onDragOver, onDragLeave, onDrop and a data-dragging marker for the drag-over style); no dsl-ui stack accepts drag events
 * @considered HorizontalStack, VerticalStack, Card
 */

import { type DragEvent, type ReactNode } from 'react';

export interface ComposerDropZoneProps {
  dragging: boolean;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDragLeave: () => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  children: ReactNode;
}

/** Drag-and-drop container of the whole field row (the row, not the textarea alone, is the drop target). */
export function ComposerDropZone({ dragging, onDragOver, onDragLeave, onDrop, children }: ComposerDropZoneProps) {
  return (
    <div onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop} data-drag-container="" data-dragging={dragging ? 'true' : undefined}>
      {children}
    </div>
  );
}
