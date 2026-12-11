import { IconButton, useAbTest, useRegisterAbTests } from '@wadeck-app/dsl-ui';
import { Keyboard, LoaderCircle, Paperclip, SendHorizontal, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react';
import { Banner, CountBadge, OWNED_ACTION_SEND_REASON, OWNED_ACTION_TEXT, StackedBanner, useMediaQuery, useOwnedAction } from '../deps.js';
import { FOCUS_RING } from '../deps.js';
import { Tooltip } from '../deps.js';
import { getPending } from '../pending.js';
import { composerBlock } from './composerBlock.js';
import { needsPolling } from './deliveryItems.js';
import { clearInFlight, getDraft, getInFlight, setDraft } from './draftStore.js';
import { ACCEPTED_MIMES } from './imagePipeline.js';
import { ImageThumbs } from './ImageThumbs.js';
import { formatBytes, sendProblem } from './limits.js';
import { DEFAULT_PRIORITY_VARIANT, PRIORITY_VARIANTS, type PriorityVariant } from './priorityVariants.js';
import { PriorityControl } from './PriorityControl.js';
import { PriorityInline } from './PriorityInline.js';
import { TransportPicker } from './TransportPicker.js';
import { typedWarning } from './TransportRow.js';
import type { AttachedImage } from './types.js';
import { useAttachImages } from './useAttachImages.js';
import { useReplyStatus } from './useReplyStatus.js';
import { useSendReply } from './useSendReply.js';
import { useSyncDelivery } from './useSyncDelivery.js';
import type { ReplyMarkerMode } from '../deps.js';
import type { ComposerProps } from './types.js';

// Height of ONE line of the field: the line of the text size plus the 0.75rem of padding, never below the hit size of the scale. The textarea grows from it
// with the density (s: 36, m: 36, ml: 38, l: 40 px), whereas the icon buttons are a fixed 36 px: each button sits in a slot of exactly this height (COMPOSER_SLOT),
// so with one line it is centred (equal space above and below), with several lines the slot, hence the button, stays at the bottom of the box (items-end).
export const COMPOSER_ONE_LINE = 'min-h-[max(var(--am-hit),calc(var(--am-lh-base)_+_0.75rem))]';

/** Holds one button of the row: as tall as one line of the field, the button centred in it. */
export const COMPOSER_SLOT = `flex shrink-0 items-center ${COMPOSER_ONE_LINE}`;

export const COMPOSER_TEXTAREA = `max-h-64 ${COMPOSER_ONE_LINE} min-w-0 flex-1 resize-none bg-transparent px-1 py-1.5 text-base text-content placeholder:text-muted focus:outline-none disabled:cursor-not-allowed disabled:opacity-60`;

/** The typed cue: the same height as a slot, the icon centred. */
export const COMPOSER_TYPED_CUE = `inline-flex ${COMPOSER_ONE_LINE} shrink-0 items-center text-muted ${FOCUS_RING}`;

// The field is disabled while a resume runs: the placeholder says when it comes back (the banner above says what happens).
const RESUMING_PLACEHOLDER = 'Resuming: you can type again when it is done';

// The spinner of the banner of an action in flight.
const ACTION_SPINNER = 'mt-0.5 h-am-icon-sm w-am-icon-sm shrink-0 animate-spin motion-reduce:animate-none';

/** Height of the field in pixels: 8 lines of 20 px plus padding. Beyond it the field scrolls. */
const MAX_FIELD_PX = 172;

/** What goes in front of the text, as the status says (the replyMarker setting of config.yml, none by default): never claims a marker that is not sent. */
const MARKER_SENTENCE: Record<ReplyMarkerMode, string> = {
  none: 'Sent as typed, with no marker line.',
  short: 'A short marker line ([agent-manager-web #id]) is added before the text.',
  full: 'A marker line ([web reply via agent-manager #id]) is added before the text.',
};

// An unknown setting (null: the status could not read it, the banner says why) says nothing rather than something wrong.
function markerSentence(marker: ReplyMarkerMode | null | undefined): string {
  return marker === null || marker === undefined ? '' : MARKER_SENTENCE[marker];
}

export function ComposerBody({ session, reencode }: ComposerProps) {
  const sessionId = session.sessionId;
  // A phone: the hint of the keys would wrap to a second line of the one-line box and be cut.
  const narrow = useMediaQuery('(max-width: 639px)');
  // The long hint (Enter sends, Shift+Enter adds a line) wraps to a second line that the one-line field clips under about 900 px: the short text there.
  const shortHint = useMediaQuery('(max-width: 899px)');
  const [text, setText] = useState(() => getDraft(sessionId).text);
  const [images, setImages] = useState<AttachedImage[]>(() => getDraft(sessionId).images);
  const [priority, setPriority] = useState<'next' | 'now'>(() => getInFlight(sessionId)?.priority ?? 'next');
  // The A/B test `send-priority` (todo #231): where the choice of when the agent reads the message lives. 'current' is the line under the field.
  const priorityTest = useAbTest<PriorityVariant>({
    id: 'send-priority',
    label: 'Send priority',
    initial: DEFAULT_PRIORITY_VARIANT,
    options: Object.fromEntries(PRIORITY_VARIANTS.map((entry) => [entry.id, { label: entry.label, hint: entry.hint }])) as Record<PriorityVariant, { label: string; hint: string }>,
  });
  useRegisterAbTests([priorityTest]);
  const priorityVariant = priorityTest.value;
  const inlinePriority = priorityVariant !== 'current' && priorityVariant !== 'shortcut' ? priorityVariant : undefined;
  const [problems, setProblems] = useState<string[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  // Every transport is probed only while the transport menu is open (an hc probe spawns one process per terminal).
  const [menuOpen, setMenuOpen] = useState(false);
  const live = useReplyStatus(sessionId, (answer) => needsPolling(answer?.messages ?? [], getPending(sessionId), Date.now()), menuOpen);
  const status = live.status;
  // The session came back (a resume) or went away (a stop): the transports are probed again, the last answer was about the other state.
  const { refresh: refreshStatus } = live;
  const lifeKey = `${session.alive}:${session.ownedState ?? ''}`;
  const lastLife = useRef(lifeKey);
  // The life the last status answer is about: until the new probe answers, the held status describes the OTHER state (after a resume it still says "ended"),
  // so it is not shown as a block: the composer reads "checking" for that moment instead of a false "this session has ended".
  const [settledLife, setSettledLife] = useState(lifeKey);
  const settling = settledLife !== lifeKey;
  useEffect(() => {
    if (lastLife.current !== lifeKey) {
      lastLife.current = lifeKey;
      void refreshStatus().then(() => setSettledLife(lifeKey));
    }
  }, [lifeKey, refreshStatus]);
  const { send, sending } = useSendReply(sessionId);
  // An action of the header is in flight (hand-over, resume, stop, interrupt): Send waits, the field and the draft stay as they are.
  const action = useOwnedAction();
  const block = composerBlock({ alive: session.alive, loading: live.loading || settling, ...(settling ? {} : { status }), error: live.error, ownedState: session.ownedState, resuming: action === 'resume' });
  const limits = status?.limits;
  const selectedTransport = status?.transports.find((transport) => transport.selected);
  const typed = selectedTransport?.deliveredAs === 'typed';
  const markerTip = markerSentence(selectedTransport?.marker);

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

  // The text and images as they are NOW: an attach that finishes later adds to these, never to the snapshot of the render that started it.
  const current = useRef({ text, images });
  const change = (nextText: string, nextImages: AttachedImage[]): void => {
    // An edited text is a new message: the id kept for the previous send is forgotten.
    if (nextText !== current.current.text) {
      clearInFlight(sessionId);
    }
    current.current = { text: nextText, images: nextImages };
    setText(nextText);
    setImages(nextImages);
    setDraft(sessionId, { text: nextText, images: nextImages });
  };
  const addImage = (image: AttachedImage, maxImages: number): boolean => {
    const { text: nowText, images: nowImages } = current.current;
    if (nowImages.length >= maxImages) {
      return false;
    }
    change(nowText, [...nowImages, image]);
    return true;
  };
  const attachFiles = useAttachImages({
    getCurrent: () => current.current,
    addImage,
    limits,
    onProblems: setProblems,
    onNotes: setNotes,
    reencode,
  });
  // Number of attaches still decoding: Send waits for them, else the message would leave without the image the user just pasted.
  const [attaching, setAttaching] = useState(0);
  const attach = async (files: readonly File[]): Promise<void> => {
    setAttaching((count) => count + 1);
    try {
      await attachFiles(files);
    } finally {
      setAttaching((count) => count - 1);
    }
  };

  const doSend = async (force?: 'now'): Promise<void> => {
    setProblems([]);
    setNotes([]);
    const effective = force ?? priority;
    const interrupting = effective === 'now';
    // Interrupt now is armed for ONE attempt: after a send, failed or not, it is disarmed (a retry must not abort another tool call by surprise).
    setPriority('next');
    const outcome = await send({ text, images, priority: effective });
    if (!outcome.ok) {
      setProblems([
        `The message was not sent, your text and images are still here. ${outcome.error}${interrupting ? " Interrupt now was reset to After current step; arm it again to retry." : ''}`,
      ]);
      return;
    }
    change('', []);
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
    } else if (priorityVariant === 'shortcut' && event.key === 'Enter' && event.ctrlKey && event.shiftKey && !event.nativeEvent.isComposing) {
      // V4: the one gesture that interrupts, nothing to arm first.
      event.preventDefault();
      requestSend('now');
    } else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      requestSend();
    }
  };
  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith('image/'));
    if (files.length > 0) {
      event.preventDefault();
      void attach(files);
    }
  };
  const onDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setDragging(false);
    if (!inactive && event.dataTransfer.files.length > 0) {
      void attach(Array.from(event.dataTransfer.files));
    }
  };

  const inactive = block !== undefined;
  // The limits are said where they matter: in the tooltip of the attach button (hover and keyboard focus), and as the counter on it once an image is attached.
  const limitsText = limits === undefined ? '' : `Up to ${limits.maxImages} images of ${formatBytes(limits.maxImageBytes)} each, ${formatBytes(limits.maxBodyBytes)} in all.`;
  const attachName = images.length > 0 && limits !== undefined ? `Attach images (${images.length} of ${limits.maxImages} attached)` : 'Attach images';
  const attachTip = inactive ? `Attach images: the session cannot receive messages` : limitsText === '' ? 'Attach images' : `Attach images. ${limitsText}`;
  // Armed with Interrupt now, the button says so (orange, lightning icon, its name): nobody sends an interruption by accident.
  // The reason of the block, when there is one, is already on the screen: the action only explains Send when nothing else does.
  const waitingReason = action !== undefined && (!inactive || block?.kind === 'resuming') ? OWNED_ACTION_SEND_REASON[action] : undefined;
  const sendLabel = priority === 'now' ? 'Send and interrupt now' : 'Send';
  const bgPeerNote = session.host === 'bg' && selectedTransport?.transportId === 'socket';
  const footerNotes = attaching > 0 || bgPeerNote;
  const shortcutTip = priorityVariant === 'shortcut' ? ' Ctrl+Shift+Enter sends and interrupts the running tool call right away.' : '';
  return (
    <div data-composer className="flex shrink-0 flex-col gap-2 border-t border-border bg-surface px-4 py-3">
      {block !== undefined && block.kind !== 'resuming' ? (
        <StackedBanner
          id="composer-block"
          variant={block.kind === 'checking' ? 'info' : 'warning'}
          text={block.text}
          action={block.kind === 'blocked' && status === undefined ? { label: 'Retry', onClick: live.refresh } : undefined}
        />
      ) : null}
      {problems.map((problem) => (
        <Banner key={problem} variant="danger">
          {problem}
        </Banner>
      ))}
      {notes.map((note) => (
        <Banner key={note} variant="info">
          {note}
        </Banner>
      ))}
      {action === undefined ? null : (
        <div data-owned-action-banner="" role="status">
          <Banner variant="info">
            <span className="flex items-start gap-2">
              <LoaderCircle aria-hidden="true" className={ACTION_SPINNER} />
              <span>{OWNED_ACTION_TEXT[action]}</span>
            </span>
          </Banner>
        </div>
      )}
      <ImageThumbs images={images} disabled={sending} onRemove={(id) => change(current.current.text, current.current.images.filter((image) => image.id !== id))} />
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex items-end gap-1 rounded border bg-surface px-1.5 py-1.5 focus-within:ring-2 focus-within:ring-primary ${dragging ? 'border-primary bg-primary-light' : 'border-border'}`}
      >
        <input
          ref={picker}
          type="file"
          hidden
          multiple
          accept={ACCEPTED_MIMES.join(',')}
          aria-label="Choose images to attach"
          onChange={(event) => {
            void attach(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
        <div data-composer-slot="" className={COMPOSER_SLOT}>
          <IconButton
            variant="ghost"
            className="relative"
            aria-label={attachName}
            tooltip={attachTip}
            disabled={inactive || sending}
            onClick={() => picker.current?.click()}
            icon={
              <>
                <Paperclip aria-hidden="true" className="h-4 w-4" />
                {images.length > 0 && limits !== undefined ? (
                  <CountBadge aria-hidden="true" className="absolute -right-0.5 -top-0.5">
                    {images.length}/{limits.maxImages}
                  </CountBadge>
                ) : null}
              </>
            }
          />
        </div>
        <textarea
          ref={field}
          data-agent-composer
          rows={1}
          value={text}
          readOnly={sending}
          disabled={inactive}
          aria-label={`Message to ${session.displayName}`}
          placeholder={block?.kind === 'resuming' ? RESUMING_PLACEHOLDER : inactive ? 'Sending is not possible, see the message above' : priority === 'now' ? 'Interrupt now is armed: Enter sends and aborts the running tool call' : narrow || shortHint ? 'Message the agent' : 'Message the agent (Enter sends, Shift+Enter adds a line)'}
          onChange={(event) => change(event.target.value, current.current.images)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          className={COMPOSER_TEXTAREA}
        />
        {typed ? (
          <Tooltip content={`Sends as typed by you. ${typedWarning(selectedTransport?.transportId ?? '')}`}>
            <span data-typed-cue="" tabIndex={0} aria-label="Sends as typed by you" className={COMPOSER_TYPED_CUE}>
              <Keyboard aria-hidden="true" className="h-am-icon-sm w-am-icon-sm" />
            </span>
          </Tooltip>
        ) : null}
        {/* The variants of the A/B test send-priority other than the current one keep the transport and the choice in this row, no line under it. */}
        {priorityVariant === 'current' ? null : (
          <div data-composer-slot="" data-composer-transport="" className={COMPOSER_SLOT}>
            <TransportPicker sessionId={sessionId} status={status} onChanged={live.refresh} onOpenChange={setMenuOpen} compact />
          </div>
        )}
        {inlinePriority === undefined || inlinePriority === 'split' ? null : (
          <div data-composer-slot="" className={COMPOSER_SLOT}>
            <PriorityInline variant={inlinePriority} priority={priority} onChange={setPriority} disabled={inactive || sending} />
          </div>
        )}
        {/* The base primary icon button, like every other primary button of the shell (danger while the interrupt is armed). */}
        <div data-composer-slot="" className={COMPOSER_SLOT}>
          <IconButton
            variant={priority === 'now' ? 'danger' : 'primary'}
            aria-label={sendLabel}
            tooltip={waitingReason !== undefined ? false : attaching > 0 ? 'Waiting for the image to be prepared' : `${priority === 'now' ? 'Interrupts the running tool call right away, no further question. Enter or Ctrl+Enter.' : `Enter or Ctrl+Enter.${shortcutTip}`}${markerTip === '' ? '' : ` ${markerTip}`}`}
            disabled={inactive || sending || attaching > 0 || action !== undefined}
            {...(waitingReason === undefined ? {} : { disabledReason: waitingReason })}
            loading={sending}
            onClick={() => requestSend()}
            icon={priority === 'now' ? <Zap aria-hidden="true" className="h-4 w-4" /> : <SendHorizontal aria-hidden="true" className="h-4 w-4" />}
          />
        </div>
        {inlinePriority === 'split' ? (
          <div data-composer-slot="" className={COMPOSER_SLOT}>
            <PriorityInline variant="split" priority={priority} onChange={setPriority} disabled={inactive || sending} />
          </div>
        ) : null}
      </div>
      {pausedPress && action !== undefined ? (
        <p data-send-paused="" role="status" className="text-xs text-muted">
          {`Sending is paused: ${OWNED_ACTION_SEND_REASON[action]}`}
        </p>
      ) : null}
      {/* The line under the field exists for the current look; the other variants only show it while one of its two notes has something to say. */}
      {priorityVariant === 'current' || footerNotes ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          {priorityVariant === 'current' ? <PriorityControl priority={priority} onChange={setPriority} disabled={inactive || sending} /> : <span />}
          <div className="flex items-center gap-3 text-xs text-muted">
            {attaching > 0 ? <span role="status">Preparing the image, Send is available when it is attached.</span> : null}
            {/* A background session has no direct pipe: what the transport picker shows (socket) is a peer message, said once in words (only when the socket transport is the selected one). */}
            {bgPeerNote ? <span data-bg-peer-note="">Sent as a peer message (a background session has no direct pipe)</span> : null}
            {/* The transport: a small control that opens the list of transports (TransportPicker). */}
            {priorityVariant === 'current' ? (
              <div data-composer-transport="" className="flex items-center">
                <TransportPicker sessionId={sessionId} status={status} onChanged={live.refresh} onOpenChange={setMenuOpen} />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
