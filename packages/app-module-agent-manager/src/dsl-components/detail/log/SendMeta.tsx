import { useUiVariant } from '../deps.js';
import { DeliveryMark } from './DeliveryMark.js';
import { PriorityMark } from './PriorityMark.js';
import { SendSlot } from './SendSlot.js';
import { SendStateLabel } from './SendStateLabel.js';
import type { SendStatus } from './SendStatus.js';

/** What the header line (or the status line of a layout without a name) holds of the state: the priority slot always, the icon or the word in the looks that have it there. */
export function SendMeta({ status }: { status: SendStatus }) {
  const variant = useUiVariant('sendStatus');
  return (
    <span data-send-meta={variant} className="inline-flex items-center gap-1">
      <SendSlot kind="priority">{status.priority === undefined ? null : <PriorityMark priority={status.priority} />}</SendSlot>
      {variant === 'slot' ? (
        <SendSlot kind="delivery">
          <DeliveryMark state={status.state} reason={status.reason} hint={status.hint} />
        </SendSlot>
      ) : null}
      {variant === 'label' ? <SendStateLabel status={status} /> : null}
      {status.actions === undefined ? null : <span data-send-actions="">{status.actions}</span>}
    </span>
  );
}
