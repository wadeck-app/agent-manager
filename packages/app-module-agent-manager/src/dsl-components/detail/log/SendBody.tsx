import type { ReactNode } from 'react';
import { useUiVariant } from '../deps.js';
import { DeliveryMark } from './DeliveryMark.js';
import { CORNER_BODY, CORNER_SLOT, EDGE_BODY, EDGE_SLOT, type SendStatus } from './SendStatus.js';

/** The body of the message, with the overlay of the looks that draw the state over it (a constant right margin keeps the text out from under the icon). */
export function SendBody({ status, children }: { status: SendStatus | undefined; children: ReactNode }) {
  const variant = useUiVariant('sendStatus');
  if (status === undefined || (variant !== 'edge' && variant !== 'corner')) {
    return <>{children}</>;
  }
  const edge = variant === 'edge';
  return (
    <div data-send-body={variant} className={edge ? EDGE_BODY : CORNER_BODY}>
      {children}
      <span data-send-slot="delivery" className={edge ? EDGE_SLOT : CORNER_SLOT} style={edge ? { height: '1lh' } : undefined}>
        <DeliveryMark state={status.state} reason={status.reason} hint={status.hint} />
      </span>
    </div>
  );
}
