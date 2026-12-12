import { Tooltip } from '../deps.js';
import { STATE_SLOT } from '../../../commons/sendStatusClasses.js';
import { deliveryTextClass, deliveryWords } from './deliveryState.js';
import { LABEL_WORD, type SendStatus } from './SendStatus.js';

/** The state as a small word in a box of fixed width, coloured by its state, the words of the state in its tooltip and accessible name. */
export function SendStateLabel({ status }: { status: SendStatus }) {
  const words = deliveryWords(status.state, status.reason, status.hint);
  return (
    <Tooltip content={words} describe={false}>
      <span role="img" aria-label={words} tabIndex={0} data-send-slot="delivery" className={`${STATE_SLOT} ${deliveryTextClass(status.state)}`}>
        {LABEL_WORD[status.state]}
      </span>
    </Tooltip>
  );
}
