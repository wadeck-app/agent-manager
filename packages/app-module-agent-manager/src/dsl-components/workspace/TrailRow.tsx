import { type ReactNode } from 'react';
import { HorizontalStack } from '@wadeck-app/dsl-ui';
import { StyledTrailRow } from '../../dsl-forks/StyledTrailRow.js';

/** The toolbar row inside the shell trail slot: capped to the room the trail row leaves it (useTrailWidth), so it wraps instead of pushing the page sideways. */
export function TrailRow({ className, children }: { className: string; children: ReactNode }) {
  return (
    <StyledTrailRow className={className}>
      {children}
    </StyledTrailRow>
  );
}
