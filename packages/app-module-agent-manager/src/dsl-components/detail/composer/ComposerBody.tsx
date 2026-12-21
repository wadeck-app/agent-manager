import { HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { OWNED_ACTION_SEND_REASON, useMediaQuery, useOwnedAction } from '../deps.js';
import { getPending } from '../pending.js';
import { ComposerBanners } from './ComposerBanners.js';
import { composerBlock } from './composerBlock.js';
import { needsPolling } from './deliveryItems.js';
import { getInFlight } from './draftStore.js';
import { ImageThumbs } from './ImageThumbs.js';
import type { ComposerProps } from './types.js';
import { useComposerDraft } from './useComposerDraft.js';
import { useReplyStatus } from './useReplyStatus.js';
import { useSendReply } from './useSendReply.js';
import { useSettledLife } from './useSettledLife.js';
import { useSyncDelivery } from './useSyncDelivery.js';
import { ComposerField } from './ComposerField.js';
import { useComposerHandlers } from './useComposerHandlers.js';
import { MyMessagesAbove, MyMessagesHint, MyMessagesLeading } from '../myMessages/MyMessagesComposerParts.js';
import { useMyMessagesComposer } from '../myMessages/useMyMessagesComposer.js';

export function ComposerBody({ session, reencode }: ComposerProps) {
  const sessionId = session.sessionId;
  // A phone: the hint of the keys would wrap to a second line of the one-line box and be cut. The long hint also wraps under about 900 px: the short text there.
  const narrow = useMediaQuery('(max-width: 639px)');
  const shortHint = useMediaQuery('(max-width: 899px)') || narrow;
  const [priority, setPriority] = useState<'next' | 'now'>(() => getInFlight(sessionId)?.priority ?? 'next');

  // Every transport is probed only while the transport menu is open (an hc probe spawns one process per terminal).
  const [menuOpen, setMenuOpen] = useState(false);
  const live = useReplyStatus(sessionId, (answer) => needsPolling(answer?.messages ?? [], getPending(sessionId), Date.now()), menuOpen);
  const status = live.status;
  const settling = useSettledLife(`${session.alive}:${session.ownedState ?? ''}`, live.refresh);
  const { send, sending } = useSendReply(sessionId);
  // An action of the header is in flight (hand-over, resume, stop, interrupt): Send waits, the field and the draft stay as they are.
  const action = useOwnedAction();
  const block = composerBlock({ alive: session.alive, loading: live.loading || settling, ...(settling ? {} : { status }), error: live.error, ownedState: session.ownedState, resuming: action === 'resume' });
  const limits = status?.limits;
  const selectedTransport = status?.transports.find((transport) => transport.selected);
  const draft = useComposerDraft({ sessionId, limits, reencode, onProblems: (p) => handlers.setProblems(p), onNotes: (n) => handlers.setNotes(n) });
  const { text, images, attaching } = draft;

  // The state of the sent messages follows the server; the log shows them (marks on the bubbles), there is no list here.
  useSyncDelivery(sessionId, status?.messages);

  const doSendImpl = async (force?: 'now'): Promise<void> => {
    handlers.setProblems([]);
    handlers.setNotes([]);
    const effective = force ?? priority;
    const interrupting = effective === 'now';
    // Interrupt now is armed for ONE attempt: after a send, failed or not, it is disarmed (a retry must not abort another tool call by surprise).
    setPriority('next');
    const outcome = await send({ text, images, priority: effective });
    if (!outcome.ok) {
      handlers.setProblems([`The message was not sent, your text and images are still here. ${outcome.error}${interrupting ? ' Interrupt now was reset to After current step; arm it again to retry.' : ''}`]);
      return;
    }
    draft.clear();
    const { auditWarning, duplicate } = outcome.response;
    handlers.setNotes([...(duplicate ? ['This message had already been sent: nothing was sent twice.'] : []), ...(auditWarning === '' ? [] : [auditWarning])]);
    void live.refresh();
  };

  const handlers = useComposerHandlers({
    text,
    images,
    limits,
    sending,
    attaching,
    block,
    action,
    priority,
    onSend: (force) => doSendImpl(force),
    onDraftAttach: (files) => draft.attach(files),
    onDraftSetText: (value) => draft.setText(value),
    onDraftClear: () => draft.clear(),
  });

  // The messages the person sent before (A/B test my-messages): putting one in the field never overwrites a draft without asking, and never sends.
  const mine = useMyMessagesComposer({ sessionId, text, setText: draft.setText, field: handlers.field });

  // The reason of the block, when there is one, is already on the screen: the action only explains Send when nothing else does.
  const waitingReason = action !== undefined && (!handlers.inactive || block?.kind === 'resuming') ? OWNED_ACTION_SEND_REASON[action] : undefined;
  const interruptArmed = priority === 'now';
  const bgPeerNote = session.host === 'bg' && selectedTransport?.transportId === 'socket';
  return (
    <VerticalStack data-composer gap="gap-2" padding="md">
      <ComposerBanners block={block} onRetry={status === undefined ? live.refresh : undefined} problems={handlers.problems} notes={handlers.notes} action={action} />
      <MyMessagesAbove mine={mine} />
      <ImageThumbs images={images} disabled={sending} onRemove={draft.removeImage} />
      <ComposerField
        field={handlers.field}
        dragging={handlers.dragging}
        onDragOver={handlers.onDragOver}
        onDragLeave={handlers.onDragLeave}
        onDrop={handlers.onDrop}
        imageCount={images.length}
        limits={limits}
        inactive={handlers.inactive}
        sending={sending}
        onAttachFiles={(files) => void draft.attach(files)}
        text={text}
        onTextChange={(value) => draft.setText(value)}
        onKeyDown={(event) => {
          if (!mine.onKeyDown(event)) {
            handlers.onKeyDown(event);
          }
        }}
        leading={<MyMessagesLeading mine={mine} inactive={handlers.inactive} />}
        onPaste={handlers.onPaste}
        displayName={session.displayName}
        resuming={block?.kind === 'resuming'}
        interruptArmed={interruptArmed}
        shortHint={shortHint}
        sessionId={sessionId}
        status={status}
        onTransportChange={live.refresh}
        onMenuOpenChange={setMenuOpen}
        priority={priority}
        onPriorityChange={setPriority}
        waitingReason={waitingReason}
        attaching={attaching}
        marker={selectedTransport?.marker}
        onSend={() => handlers.requestSend()}
      />
      <MyMessagesHint mine={mine} />
      {handlers.pausedPress && action !== undefined ? (
        <Text data={{ 'send-paused': '' }} text={`Sending is paused: ${OWNED_ACTION_SEND_REASON[action]}`} size="xs" tone="muted" live />
      ) : null}
      {/* The line under the field only exists while one of its two notes has something to say. */}
      {attaching > 0 || bgPeerNote ? (
        <HorizontalStack role="status" wrap gap="gap-4" align="items-center">
          {attaching > 0 ? <Text text="Preparing the image, Send is available when it is attached." size="xs" tone="muted" /> : null}
          {/* A background session has no direct pipe: what the transport picker shows (socket) is a peer message, said once in words (only when the socket transport is the selected one). */}
          {bgPeerNote ? <Text data-bg-peer-note="" text="Sent as a peer message (a background session has no direct pipe)" size="xs" tone="muted" /> : null}
        </HorizontalStack>
      ) : null}
    </VerticalStack>
  );
}

export { ComposerField, type ComposerFieldProps } from './ComposerField.js';
export { useComposerHandlers, type ComposerHandlers } from './useComposerHandlers.js';
