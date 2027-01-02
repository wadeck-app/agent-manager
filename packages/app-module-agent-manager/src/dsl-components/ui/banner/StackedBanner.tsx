import { useContext, useEffect, useRef } from 'react';
import { ButtonAction, type BannerVariant } from '@wadeck-app/dsl-ui';
import type { ActionOutcome } from '../actions/actionResult.js';
import { SetterContext } from './bannerStackKit.js';
import { FoldedBanner } from './FoldedBanner.js';
import { usePendingAction } from '../actions/usePendingAction.js';

/**
 * A message for the stack of the page (draws nothing itself). Without a stack above it, it is a folded banner of its own, so it never goes missing.
 * `onClick` may change at every render: only the latest is called. It may return a promise of an ActionResult: the button is busy while it runs and the banner
 * says when it was checked and what the result is (never a click that visibly does nothing).
 */
export function StackedBanner({ id, variant, text, action, details }: { id: string; variant: BannerVariant; text: string; details?: string[] | undefined; action?: { label: string; onClick: () => ActionOutcome } | undefined }) {
  const stack = useContext(SetterContext);
  const pending = usePendingAction(() => action?.onClick());
  const start = useRef(pending.start);
  start.current = pending.start;
  const label = action?.label;
  const { busy, line } = pending;
  // A key for the effect: a new array with the same lines must not re-register the message.
  const detailsKey = (details ?? []).join('\n');
  useEffect(() => {
    if (stack === null) {
      return undefined;
    }
    stack(id, { variant, text, actionLabel: label, busy, line, details: detailsKey === '' ? undefined : detailsKey.split('\n') }, () => start.current());
    return () => stack(id, undefined, () => undefined);
  }, [stack, id, variant, text, label, busy, line, detailsKey]);
  if (stack !== null) {
    return null;
  }
  return (
    <FoldedBanner
      variant={variant}
      text={text}
      line={line}
      details={details}
      action={action === undefined ? undefined : <ButtonAction variant="secondary" size="sm" label={action.label} loading={busy} onClick={pending.start} />}
    />
  );
}
