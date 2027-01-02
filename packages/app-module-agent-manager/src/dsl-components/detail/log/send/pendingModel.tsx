import { UNCONFIRMED_AFTER_MS, type PendingMessage } from '#dsl-components/detail/pending.js';
import type { MarkState } from './deliveryState.js';
import { firstLine } from '../frame/format.js';
import { PendingActions } from './PendingActions.js';
import type { RowModel } from '../rows/rowModelTypes.js';
import { PendingMessageBody } from '#dsl-forks/detail/log/PendingMessageBody.js';

/** What a pending message is shown as: sending, delivered, seen, a problem, or (nothing in the transcript after UNCONFIRMED_AFTER_MS) not confirmed. */
export function pendingMark(message: PendingMessage, now: number): { state: MarkState; reason: string; hint: string } {
  if (message.state === 'failed') {
    return { state: 'failed', reason: message.error ?? 'Nothing was sent.', hint: '' };
  }
  if ((message.state === 'sending' || message.state === 'delivered') && now - message.sentAt > UNCONFIRMED_AFTER_MS) {
    return { state: 'unconfirmed', reason: 'The transcript has not shown this message yet.', hint: 'Check that the session is still open and accepts messages from other sessions.' };
  }
  const reason = message.state === 'sending' ? 'The request is in flight.' : message.state === 'delivered' ? 'Sent to the session; waiting for it to appear in the transcript.' : 'The agent took it; waiting for the transcript.';
  return { state: message.state, reason, hint: '' };
}

/** A message the user just sent, before the transcript echoes it: at the end of the log, with its delivery and priority as small marks. */
export function describePending(message: PendingMessage, now: number): RowModel {
  const mark = pendingMark(message, now);
  const problem = mark.state === 'failed';
  return {
    key: `pending:${message.messageId}`,
    role: 'user',
    icon: problem ? 'triangle-alert' : 'clock',
    label: 'You',
    summary: firstLine(message.text) || `${message.imageCount} image(s)`,
    timestamp: message.sentAt,
    tone: problem ? 'error' : 'muted',
    expandable: false,
    ...(message.priority === 'now' ? { cue: 'interrupt' as const } : {}),
    send: {
      state: mark.state,
      reason: mark.reason,
      hint: mark.hint,
      ...(message.priority === undefined ? {} : { priority: message.priority }),
      ...(mark.state === 'failed' || mark.state === 'unconfirmed' ? { actions: <PendingActions message={message} /> } : {}),
    },
    body: () => <PendingMessageBody message={message} problem={problem} />,
  };
}
