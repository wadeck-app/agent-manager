import { useCallback, useRef, useState } from 'react';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { addPending, getPending, removePending, rememberImages, updatePending } from '#dsl-components/detail/pending.js';
import { clearInFlight, getInFlight, setInFlight } from '../draft/draftStore.js';
import { newMessageId, postReply, type SendInput, type SendOutcome } from './postReply.js';

export type { SendInput, SendOutcome } from './postReply.js';

function fingerprint(input: SendInput): string {
  return JSON.stringify([input.text, input.priority, input.images.map((image) => image.id)]);
}

/**
 * POST /sessions/:id/reply. The log shows the message at once (pending store). A failed send keeps its message id: sending the SAME payload again
 * reuses it, so the server never delivers it twice (the answer then says `duplicate`). A changed payload gets a new id and the failed one is dropped.
 */
export function useSendReply(sessionId: string): { send: (input: SendInput) => Promise<SendOutcome>; sending: boolean } {
  const [sending, setSending] = useState(false);
  const { sendReply } = useFeedActions();
  const retry = useRef<{ print: string; messageId: string } | undefined>(undefined);
  // After a reload the id of the send that was in flight comes back from the storage (images do not survive a reload, so only a text-only send matches).
  const restored = useRef(false);
  if (!restored.current) {
    restored.current = true;
    const kept = getInFlight(sessionId);
    if (kept !== undefined) {
      retry.current = { print: fingerprint({ text: kept.text, priority: kept.priority, images: [] }), messageId: kept.messageId };
    }
  }

  const send = useCallback(
    async (input: SendInput): Promise<SendOutcome> => {
      const print = fingerprint(input);
      const previous = retry.current;
      const messageId = previous?.print === print ? previous.messageId : newMessageId();
      if (previous !== undefined && previous.messageId !== messageId) {
        removePending(sessionId, previous.messageId);
      }
      retry.current = { print, messageId };
      setInFlight(sessionId, { messageId, text: input.text, priority: input.priority });
      if (getPending(sessionId).some((message) => message.messageId === messageId)) {
        updatePending(sessionId, messageId, { state: 'sending', error: undefined, priority: input.priority });
      } else {
        addPending({ messageId, sessionId, text: input.text, imageCount: input.images.length, sentAt: Date.now(), state: 'sending', priority: input.priority });
      }
      rememberImages(messageId, input.images);
      setSending(true);
      const outcome = await postReply(sendReply, sessionId, messageId, input);
      setSending(false);
      if (!outcome.ok) {
        updatePending(sessionId, messageId, { state: 'failed', error: outcome.error });
        return outcome;
      }
      retry.current = undefined;
      clearInFlight(sessionId);
      updatePending(sessionId, messageId, { state: outcome.response.deliveryUi === 'sending' ? 'sending' : outcome.response.deliveryUi });
      return outcome;
    },
    [sessionId, sendReply],
  );

  return { send, sending };
}
