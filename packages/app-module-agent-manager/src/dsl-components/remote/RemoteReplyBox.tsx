import { useRef, useState } from 'react';
import { ButtonAction, FieldTextarea, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { RemoteReplyOk, RemoteRowDto } from '@/commons/remote.js';
import { failureText, runAction } from '../data/http.js';
import { useFeedActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { newRemoteMessageId } from './remoteModel.js';

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent'; text: string } | { kind: 'failed'; text: string };

/**
 * The reply box of a remote agent (text only, phase 1). The composer of the local agents is tied to the local pending store, the draft store and the transport
 * picker, so this is a small one. A failed send keeps its message id: Retry sends the SAME id and the peer never delivers it twice; editing the text makes a new message.
 * "Sent" is never "confirmed": the peer's transcript is not read from here.
 */
export function RemoteReplyBox({ row, onSettled }: { row: RemoteRowDto; onSettled: () => void }) {
  const { sendRemoteReply } = useFeedActions();
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const messageId = useRef<string | undefined>(undefined);
  const sending = status.kind === 'sending';

  const change = (value: string): void => {
    // A changed text is another message: the failed one is dropped with its id.
    messageId.current = undefined;
    setText(value);
    if (status.kind !== 'sending') {
      setStatus({ kind: 'idle' });
    }
  };

  const send = async (): Promise<void> => {
    messageId.current ??= newRemoteMessageId();
    setStatus({ kind: 'sending' });
    const result = await runAction<RemoteReplyOk | { ok: false }>(() => sendRemoteReply({ peer: row.peer, sessionId: row.sessionId, text, messageId: messageId.current as string }));
    if (result.ok && result.value.ok) {
      messageId.current = undefined;
      setText('');
      setStatus({ kind: 'sent', text: result.value.text });
    } else {
      setStatus({ kind: 'failed', text: result.ok ? failureText(result.value, 200) : result.text });
    }
    onSettled();
  };

  return (
    <VerticalStack gap="gap-1" data-remote-reply={row.key}>
      <FieldTextarea label={`Message to ${row.name}`} hideLabel rows={3} value={text} onChange={change} disabled={sending} placeholder={`Message to ${row.name} (text only)`} data-remote-composer="" />
      <HorizontalStack gap="gap-2" align="items-center" wrap>
        {status.kind === 'failed' ? (
          <ButtonAction variant="primary" size="sm" icon="rotate-cw" label="Retry send" loading={sending} disabled={sending || text.trim() === ''} onClick={() => void send()} />
        ) : (
          <ButtonAction variant="primary" size="sm" icon="send" label={`Send to ${row.peer}`} loading={sending} disabled={sending || text.trim() === ''} disabledReason={text.trim() === '' ? 'Type a message first' : undefined} onClick={() => void send()} />
        )}
        {row.stale ? <Text text={`${row.peer} did not answer the last check: this agent may be gone.`} tone="warning" size="xs" /> : null}
      </HorizontalStack>
      {status.kind === 'sent' ? <Text text={status.text} tone="success" size="xs" live data={{ remote: "sent" }} /> : null}
      {status.kind === 'failed' ? (
        <Text text={`Not delivered. ${status.text}`} tone="danger" size="xs" live data={{ remote: "failed" }} />
      ) : null}
    </VerticalStack>
  );
}
