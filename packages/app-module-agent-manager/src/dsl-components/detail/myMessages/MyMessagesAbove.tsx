import { VerticalStack } from '@wadeck-app/dsl-ui';
import { InsertChoice } from './InsertChoice.js';
import { RecentChips } from './RecentChips.js';
import type { MyMessagesComposer } from './useMyMessagesComposer.js';

/** Above the field: the chips of the variant `chips`, and the question when a message is offered over a draft. Nothing for the variant `off`. */
export function MyMessagesAbove({ mine }: { mine: MyMessagesComposer }) {
  if (mine.variant === 'off' && mine.fill.pending === undefined) {
    return null;
  }
  return (
    <VerticalStack gap="gap-1" data-my-messages-above="">
      {mine.variant === 'chips' ? <RecentChips view={mine.view} onPick={mine.fill.offer} /> : null}
      <InsertChoice fill={mine.fill} />
    </VerticalStack>
  );
}
