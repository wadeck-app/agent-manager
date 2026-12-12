import { HorizontalStack } from '@wadeck-app/dsl-ui';
import { PriorityWord } from './PriorityWord.js';
import { SendStateLabel } from './SendStateLabel.js';
import type { SendStatus } from './SendStatus.js';
import { SendActionsWrapper } from '../../../dsl-forks/detail/log/SendActionsWrapper.js';

/** What the header line (or the status line of a layout without a name) holds of the state of a sent message: the priority word, the state word, the actions (plain text, D67). */
export function SendMeta({ status }: { status: SendStatus }) {
  return (
    <HorizontalStack gap="gap-2" align="items-center" as="span" data-send-meta="">
      <PriorityWord priority={status.priority} />
      <SendStateLabel status={status} />
      {status.actions === undefined ? null : <SendActionsWrapper>{status.actions}</SendActionsWrapper>}
    </HorizontalStack>
  );
}
