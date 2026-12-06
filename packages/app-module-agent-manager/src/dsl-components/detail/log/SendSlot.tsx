import type { ReactNode } from 'react';
import { SEND_SLOT } from './SendStatus.js';

/** One fixed box of the sent-message line: the priority mark or the delivery mark (empty when there is none, the box stays). */
export function SendSlot({ kind, children }: { kind: 'priority' | 'delivery'; children?: ReactNode }) {
  return (
    <span data-send-slot={kind} className={SEND_SLOT}>
      {children}
    </span>
  );
}
