import { IconButton } from '@wadeck-app/dsl-ui';
import { SendHorizontal, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react';
import { OWNED_ACTION_SEND_REASON, useMediaQuery, useOwnedAction } from '../deps.js';
import { getPending } from '../pending.js';
import { AttachButton } from './AttachButton.js';
import { BoltToggle } from './BoltToggle.js';
import { ComposerBanners } from './ComposerBanners.js';
import { composerBlock } from './composerBlock.js';
import { COMPOSER_SLOT, COMPOSER_TEXTAREA, MAX_FIELD_PX } from './composerLook.js';
import { composerPlaceholder, markerSentence, sendTip } from './composerText.js';
import { needsPolling } from './deliveryItems.js';
import { getInFlight } from './draftStore.js';
import { ImageThumbs } from './ImageThumbs.js';
import { sendProblem } from './limits.js';
import { TransportPicker } from './TransportPicker.js';
import type { ComposerProps } from './types.js';
import { useComposerDraft } from './useComposerDraft.js';
import { useReplyStatus } from './useReplyStatus.js';
import { useSendReply } from './useSendReply.js';
import { useSettledLife } from './useSettledLife.js';
import { useSyncDelivery } from './useSyncDelivery.js';

export function ComposerBody({ session, reencode }: ComposerProps) {
  const sessionId = session.sessionId;
  // A phone: the hint of the keys would wrap to a second line of the one-line box and be cut. The long hint also wraps under about 900 px: the short text there.
  const narrow = useMediaQuery('(max-width: 639px)');
  const shortHint = useMediaQuery('(max-width: 899px)') || narrow;
  const [priority, setPriority] = useState<'next' | 'now'>(() => getInFlight(sessionId)?.priority ?? 'next');
  const [problems, setProblems] = useState<string[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);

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
  const draft = useComposerDraft({ sessionId, limits, reencode, onProblems: setProblems, onNotes: setNotes });
  const { text, images, attaching } = draft;

  // The state of the sent messages follows the server; the log shows them (marks on the bubbles), there is no list here.
  useSyncDelivery(sessionId, status?.messages);

  // The field grows with its text up to MAX_FIELD_PX. A height set through the DOM is allowed by the content-security policy.
  useEffect(() => {
    const element = field.current;
    if (element !== null) {
      element.style.height = 'auto';
      element.style.height = `${Math.min(element.scrollHeight, MAX_FIELD_PX)}px`;
    }
  }, [text]);

  const doSend = async (force?: 'now'): Promise<void> => {
    setProblems([]);
    setNotes([]);
    const effective = force ?? priority;
    const interrupting = effective === 'now';
    // Interrupt now is armed for ONE attempt: after a send, failed or not, it is disarmed (a retry must not abort another tool call by surprise).
    setPriority('next');
    const outcome = await send({ text, images, priority: effective });
    if (!outcome.ok) {
      setProblems([`The message was not sent, your text and images are still here. ${outcome.error}${interrupting ? ' Interrupt now was reset to After current step; arm it again to retry.' : ''}`]);
      return;
    }
    draft.clear();
    const { auditWarning, duplicate } = outcome.response;
    setNotes([...(duplicate ? ['This message had already been sent: nothing was sent twice.'] : []), ...(auditWarning === '' ? [] : [auditWarning])]);
    void live.refresh();
  };

  // The user pressed Enter while an action of the header ran: the draft stays, and the reason is said under the field until the action ends.
  const [pausedPress, setPausedPress] = useState(false);
  useEffect(() => {
    if (action === undefined) {
      setPausedPress(false);
    }
  }, [action]);
  const requestSend = (force?: 'now'): void => {
    if (block === undefined && action !== undefined) {
      setPausedPress(true);
    }
    if (block !== undefined || sending || attaching > 0 || action !== undefined) {
      return;
    }
    const problem = limits === undefined ? 'The limits of the server are not known yet.' : sendProblem(text, images, limits);
    if (problem !== undefined) {
      setProblems([problem]);
      return;
    }
    setProblems([]);
    // Priority 'now' sends directly: choosing "Interrupt now" was the user's explicit confirmation (the chip's tooltip says what is lost). The server still
    // requires confirmNow: true for it, which useSendReply sets for exactly this case.
    void doSend(force);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Escape') {
      event.currentTarget.blur();
    } else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      requestSend();
    }
  };
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith('image/'));
    if (files.length > 0) {
      event.preventDefault();
      void draft.attach(files);
    }
  };
  const inactive = block !== undefined;
  const onDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setDragging(false);
    if (!inactive && event.dataTransfer.files.length > 0) {
      void draft.attach(Array.from(event.dataTransfer.files));
    }
  };

  // The reason of the block, when there is one, is already on the screen: the action only explains Send when nothing else does.
  const waitingReason = action !== undefined && (!inactive || block?.kind === 'resuming') ? OWNED_ACTION_SEND_REASON[action] : undefined;
  const interruptArmed = priority === 'now';
  const bgPeerNote = session.host === 'bg' && selectedTransport?.transportId === 'socket';
  return (
    <div data-composer className="flex shrink-0 flex-col gap-2 border-t border-border bg-surface px-4 py-3">
      <ComposerBanners block={block} onRetry={status === undefined ? live.refresh : undefined} problems={problems} notes={notes} action={action} />
      <ImageThumbs images={images} disabled={sending} onRemove={draft.removeImage} />
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex items-end gap-1 rounded border bg-surface px-1.5 py-1.5 focus-within:ring-2 focus-within:ring-primary ${dragging ? 'border-primary bg-primary-light' : 'border-border'}`}
      >
        <div data-composer-slot="" className={COMPOSER_SLOT}>
          <AttachButton imageCount={images.length} limits={limits} inactive={inactive} disabled={inactive || sending} onFiles={(files) => void draft.attach(files)} />
        </div>
        <textarea
          ref={field}
          data-agent-composer
          rows={1}
          value={text}
          readOnly={sending}
          disabled={inactive}
          aria-label={`Message to ${session.displayName}`}
          placeholder={composerPlaceholder({ resuming: block?.kind === 'resuming', inactive, interruptArmed, short: shortHint })}
          onChange={(event) => draft.setText(event.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          className={COMPOSER_TEXTAREA}
        />
        {/* The transport and the interrupt toggle are icons of the field row, no line under it. */}
        <div data-composer-slot="" data-composer-transport="" className={COMPOSER_SLOT}>
          <TransportPicker sessionId={sessionId} status={status} onChanged={live.refresh} onOpenChange={setMenuOpen} />
        </div>
        <div data-composer-slot="" className={COMPOSER_SLOT}>
          <BoltToggle priority={priority} onChange={setPriority} disabled={inactive || sending} />
        </div>
        {/* The base primary icon button, like every other primary button of the shell (danger while the interrupt is armed). */}
        <div data-composer-slot="" className={COMPOSER_SLOT}>
          <IconButton
            variant={interruptArmed ? 'danger' : 'primary'}
            aria-label={interruptArmed ? 'Send and interrupt now' : 'Send'}
            tooltip={sendTip({ waiting: waitingReason !== undefined, attaching: attaching > 0, interruptArmed, markerTip: markerSentence(selectedTransport?.marker) })}
            disabled={inactive || sending || attaching > 0 || action !== undefined}
            {...(waitingReason === undefined ? {} : { disabledReason: waitingReason })}
            loading={sending}
            onClick={() => requestSend()}
            icon={interruptArmed ? <Zap aria-hidden="true" className="h-4 w-4" /> : <SendHorizontal aria-hidden="true" className="h-4 w-4" />}
          />
        </div>
      </div>
      {pausedPress && action !== undefined ? (
        <p data-send-paused="" role="status" className="text-xs text-muted">
          {`Sending is paused: ${OWNED_ACTION_SEND_REASON[action]}`}
        </p>
      ) : null}
      {/* The line under the field only exists while one of its two notes has something to say. */}
      {attaching > 0 || bgPeerNote ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          {attaching > 0 ? <span role="status">Preparing the image, Send is available when it is attached.</span> : null}
          {/* A background session has no direct pipe: what the transport picker shows (socket) is a peer message, said once in words (only when the socket transport is the selected one). */}
          {bgPeerNote ? <span data-bg-peer-note="">Sent as a peer message (a background session has no direct pipe)</span> : null}
        </div>
      ) : null}
    </div>
  );
}
