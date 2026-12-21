import { Text } from '@wadeck-app/dsl-ui';
import type { MyMessagesComposer } from './useMyMessagesComposer.js';

/** Under the field: what the arrow keys do (variant `recall`), or where the cycle is. */
export function MyMessagesHint({ mine }: { mine: MyMessagesComposer }) {
  return mine.recallHint === undefined ? null : <Text data={{ 'my-messages-hint': '' }} live size="xs" tone="muted" text={mine.recallHint} />;
}
