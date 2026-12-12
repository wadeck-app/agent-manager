import { type ReactNode } from 'react';

/** The bar of a drop position: above or below the element it sits in (which must be `relative`).
 * This is a fork awaiting @upstream DropIndicator in dsl-ui.
 */
export function DropBar({ edge }: { edge: 'before' | 'after' | undefined }): ReactNode {
  if (edge === undefined) {
    return null;
  }
  // Temporary fork: needs dsl-ui DropIndicator component
  return <span aria-hidden="true" data-drop-indicator={edge} className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-primary ${edge === 'before' ? 'top-0' : 'bottom-0'}`} />;
}
