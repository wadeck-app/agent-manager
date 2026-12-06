import { Tooltip } from '../deps.js';
import { deliveryTextClass, deliveryWords } from './DeliveryMark.js';
import { LABEL_SLOT, LABEL_WORD, type SendStatus } from './SendStatus.js';

/** The state as a small word (look D) in a slot of fixed width, coloured like its icon, the words of the state in its tooltip and accessible name. */
export function SendStateLabel({ status }: { status: SendStatus }) {
  const words = deliveryWords(status.state, status.reason, status.hint);
  return (
    <Tooltip content={words} describe={false}>
      <span role="img" aria-label={words} tabIndex={0} data-send-slot="delivery" className={`${LABEL_SLOT} ${deliveryTextClass(status.state)}`}>
        {LABEL_WORD[status.state]}
      </span>
    </Tooltip>
  );
}
