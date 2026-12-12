import { type ReactNode } from 'react';

/**
 * @fork
 * @upstream DropIndicator
 * @lacks a visual indicator showing where a dragged item will be dropped (above or below), with customizable edge positioning
 * @considered ScrollArea, Icon
 */
export function DropBar({ edge }: { edge: 'before' | 'after' | undefined }): ReactNode {
  if (edge === undefined) {
    return null;
  }
  return <span aria-hidden="true" data-drop-indicator={edge} className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-primary ${edge === 'before' ? 'top-0' : 'bottom-0'}`} />;
}
