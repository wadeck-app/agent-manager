import { Text } from '@wadeck-app/dsl-ui';
import { remainingText } from '@/dsl-components/logic/guardrails.js';
import type { SessionBlocksDto } from '@/dsl-components/shared.js';

/** The three-way sentence of the refused bypass requests: timed out, some refused, none. */
export function RefusedCell({ item, now }: { item: SessionBlocksDto; now: number }) {
  if (item.timeoutUntil !== null) {
    return <Text text={`Timed out for ${remainingText(item.timeoutUntil - now)} after ${item.refusedCount} refused requests`} tone="warning" />;
  }
  if (item.refusedCount > 0) {
    return <Text text={`${item.refusedCount} refused (3 start a 30 min timeout)`} />;
  }
  return <Text text="none refused" tone="muted" />;
}
