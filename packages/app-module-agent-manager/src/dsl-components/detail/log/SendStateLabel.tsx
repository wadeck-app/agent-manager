import { SendStateLabelFork } from '../../../dsl-forks/SendStateLabelFork.js';
import { deliveryTextClass, deliveryWords } from './deliveryState.js';
import { LABEL_WORD, type SendStatus } from './SendStatus.js';

/** The state as a small word in a box of fixed width, coloured by its state, the words of the state in its tooltip and accessible name. */
export function SendStateLabel({ status }: { status: SendStatus }) {
  const words = deliveryWords(status.state, status.reason, status.hint);
  return (
    <SendStateLabelFork
      label={LABEL_WORD[status.state]}
      tooltip={words}
      colorClass={deliveryTextClass(status.state)}
    />
  );
}
