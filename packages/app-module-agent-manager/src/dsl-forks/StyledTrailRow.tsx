/**
 * @fork
 * @upstream TrailRow
 * @lacks className prop for styling a container that wraps toolbar content
 * @considered HorizontalStack
 */

import { useRef, type ReactNode } from 'react';
import { useTrailWidth } from '../dsl-components/workspace/useTrailWidth.js';

/** The toolbar row inside the shell trail slot: capped to the room the trail row leaves it (useTrailWidth), so it wraps instead of pushing the page sideways. */
export function StyledTrailRow({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useTrailWidth(ref);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
