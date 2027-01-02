import { ButtonAction, HorizontalStack, Text } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { retryPending } from '#dsl-components/detail/composer/send/retryPending.js';
import { Tooltip } from '#dsl-components/detail/deps.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { canRetry, dismissPending, type PendingMessage } from '#dsl-components/detail/pending.js';

/**
 * What can be done with a message that failed or was never confirmed: send it again as a NEW message (same text, priority and images) or dismiss it (it is then
 * forgotten for good, also after a reload). Retry is offered only when everything needed to send it as it was is still known. Plain words (D67), no icon.
 */
export function PendingActions({ message }: { message: PendingMessage }) {
  const { sendReply } = useFeedActions();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const retry = canRetry(message);
  const send = async (): Promise<void> => {
    setBusy(true);
    setProblem('');
    const outcome = await retryPending(message, sendReply);
    setBusy(false);
    if (!outcome.ok) {
      setProblem(outcome.error);
    }
  };
  return (
    <HorizontalStack gap="gap-2">
      {retry ? (
        <Tooltip content="Send it again as a new message (same text, priority and images)">
          <ButtonAction variant="link" size="xs" label="Retry" disabled={busy} onClick={() => void send()} />
        </Tooltip>
      ) : null}
      <Tooltip content="Dismiss this message: it is forgotten here, nothing is sent">
        <ButtonAction variant="link" size="xs" label="Dismiss" onClick={() => dismissPending(message.sessionId, message.messageId)} />
      </Tooltip>
      {problem !== '' ? <Text text={problem} visuallyHidden live="assertive" /> : null}
    </HorizontalStack>
  );
}
