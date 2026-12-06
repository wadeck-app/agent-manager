import { Tooltip, useUiVariant } from '../deps.js';
import { deliveryWords } from './DeliveryMark.js';
import { BAR, BAR_COLOR, BAR_HIT, type SendStatus } from './SendStatus.js';

/** The colour bar at the left edge of the message (look C): out of the flow, so it takes no room. */
export function SendBar({ status }: { status: SendStatus | undefined }) {
  const variant = useUiVariant('sendStatus');
  if (status === undefined || variant !== 'bar') {
    return null;
  }
  const words = deliveryWords(status.state, status.reason, status.hint);
  return (
    <Tooltip content={words} describe={false} className={BAR_HIT}>
      <span role="img" aria-label={words} tabIndex={0} data-send-bar={status.state} className={`${BAR} ${BAR_COLOR[status.state]}`} />
    </Tooltip>
  );
}
