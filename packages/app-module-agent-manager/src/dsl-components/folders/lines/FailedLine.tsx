import { Banner } from '@wadeck-app/dsl-ui';
import type { ActionOutcome } from '#dsl-components/ui/actions/actionResult.js';
import { PendingButton } from '#dsl-components/ui/actions/PendingButton.js';

/** A failure with what to do, and a retry when asking again can help. */
export function FailedLine({ text, onRetry }: { text: string; onRetry?: () => ActionOutcome }) {
  return (
    <Banner variant="danger" action={onRetry === undefined ? undefined : <PendingButton icon="rotate-cw" label="Retry" onAction={onRetry} />}>
      {text}
    </Banner>
  );
}
