import { InsertChoice } from './InsertChoice.js';
import type { MyMessagesComposer } from './useMyMessagesComposer.js';

/** Above the field: the question asked when a message is offered over a draft (nothing otherwise). */
export function MyMessagesAbove({ mine }: { mine: MyMessagesComposer }) {
  return <InsertChoice fill={mine.fill} />;
}
