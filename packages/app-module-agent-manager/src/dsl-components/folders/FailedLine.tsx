import { Banner } from '@wadeck-app/dsl-ui';
import { RotateCw } from 'lucide-react';
import type { ActionOutcome } from '../ui/actionResult.js';
import { PendingButton } from '../ui/PendingButton.js';

/** A failure with what to do, and a retry when asking again can help. */
export function FailedLine({ text, onRetry }: { text: string; onRetry?: () => ActionOutcome }) {
  return (
    <div className="p-1">
      <Banner
        variant="danger"
        action={
          onRetry === undefined ? undefined : (
<PendingButton icon={<RotateCw aria-hidden="true" className="h-3.5 w-3.5" />} label="Retry" onAction={onRetry} />
          )
        }
      >
        {text}
      </Banner>
    </div>
  );
}
