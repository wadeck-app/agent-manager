import { ButtonAction } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';
import type { ActionOutcome } from './actionResult.js';
import { usePendingAction } from './usePendingAction.js';

/**
 * A button that runs `onAction` and answers: busy (spinner, disabled, aria-busy) while it runs, then the time and the result ("Checked 12:00:01: still failing:
 * <reason>") next to it. For an action that stays on screen when it fails again, where a click would otherwise look like nothing happened.
 */
export function PendingButton({ label, icon, onAction }: { label: string; icon?: ReactNode; onAction: () => ActionOutcome }) {
  const pending = usePendingAction(onAction);
  return (
    <span className="flex flex-wrap items-center justify-end gap-2">
      {pending.line === undefined ? null : (
        <span data-action-result="" className="text-xs">
          {pending.line}
        </span>
      )}
      <ButtonAction variant="secondary" size="sm" icon={icon} label={label} loading={pending.busy} onClick={pending.start} />
    </span>
  );
}
