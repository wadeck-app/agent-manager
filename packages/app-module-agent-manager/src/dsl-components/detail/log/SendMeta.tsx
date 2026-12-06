import { PriorityWord } from './PriorityWord.js';
import { SendStateLabel } from './SendStateLabel.js';
import type { SendStatus } from './SendStatus.js';

/** What the header line (or the status line of a layout without a name) holds of the state of a sent message: the priority word, the state word, the actions (plain text, D67). */
export function SendMeta({ status }: { status: SendStatus }) {
  return (
    <span data-send-meta="" className="inline-flex items-center gap-2">
      <PriorityWord priority={status.priority} />
      <SendStateLabel status={status} />
      {status.actions === undefined ? null : <span data-send-actions="">{status.actions}</span>}
    </span>
  );
}
