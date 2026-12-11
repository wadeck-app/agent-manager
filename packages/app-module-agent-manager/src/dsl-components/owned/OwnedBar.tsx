import { Banner, ButtonAction, CompactSelect, ConfirmDialog, IconButton, NoticeList, NoticeRow } from '@wadeck-app/dsl-ui';
import { noticeRowProps } from '../logic/notices.js';
import { CircleFadingPlay, CircleStop, Square, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Scope } from '../ui/Scope.js';
import { failureText, requestJson } from '../data/http.js';
import type { AgentRow } from '../data/types.js';
import { MOVE_DAEMON_DOWN } from '../logic/adoptSwitch.js';
import { PERMISSION_MODE_OPTIONS, YOLO_WARNING, isRiskyMode } from '../logic/launchForm.js';
import { endedBannerText } from '../logic/exitText.js';
import { lastResultNotice } from '../logic/lastResultNotice.js';
import { TOOL_LABEL, isBgOwned, isLiveBg, isLiveWeb, isOwned } from '../logic/owned.js';
import type { OwnedForgetResponse, OwnedInterruptResponse, OwnedPermissionModeResponse, OwnedSessionDto, OwnedSessionResponse } from '../shared.js';
import { DIALOG_PARA } from '../ui/dialogText.js';
import { useMediaQuery } from '../ui/hooks.js';
import { BgAttach } from './BgAttach.js';
import { BG_NO_INTERRUPT, BG_NO_MODE, BgLimits } from './BgLimits.js';
import { HostBadge } from './OwnedChips.js';
import { useReportOwnedAction } from './OwnedAction.js';
import { OwnedStateChip } from './OwnedStateChip.js';
import { StartDaemon } from '../launch/StartDaemon.js';
import { DAEMON_DOWN_REASON, useDaemonDown } from './DaemonState.js';
import { SwitchAction } from './SwitchAction.js';
import { useOwnedSession } from './useOwnedSession.js';
import type { OwnedChange } from '../workspace/useOwnedRows.js';

const STDERR_TAIL = 'mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-am-mono';

// The header icon glyphs say what they do by colour: Stop is red, Resume is blue (Interrupt shares the square glyph and stays uncoloured).
const STOP_GLYPH = 'h-4 w-4 text-danger-text';
const RESUME_GLYPH = 'h-4 w-4 text-hue-blue';
// The red marker of a live session in YOLO: border, fill and text all danger tokens.
const YOLO_MARK = 'shrink-0 rounded border border-danger bg-danger-bg px-1.5 text-xs font-semibold text-danger-text';
// The longest mode label ("default: ask before each tool") fits whole; on a phone the select shrinks to the row instead of overflowing.
const MODE_ROW = 'max-w-full [&_select]:max-w-full';
// The label is a flex row that may shrink below its content (min-w-0), and so is the span of the select: without it the select keeps its full width and leaves the row.
const MODE_LABEL = 'flex min-w-0 max-w-full items-center gap-1.5 text-sm text-muted [&>span]:min-w-0 [&>span]:shrink';

export interface OwnedBarProps {
  session: AgentRow;
  /** A change the daemon confirmed: the list shows it before the next poll. */
  onChange: (change: OwnedChange) => void;
  /** The session was forgotten: the page leaves its detail. */
  onForgotten: () => void;
  /** The one-line header: the controls go into `slot` as icon buttons (nothing is drawn until the header gave its slot), and the notices stay here. Absent: the controls row of the detailed header. */
  inline?: { slot: HTMLElement | null };
}

type Pending = 'stop' | 'resume' | 'forget' | 'yolo';

/** The honest text of a resume: what comes back and what does not. */
export const RESUME_TEXT = 'Resume restores the conversation: Claude Code reloads the transcript. The turn that was running when the daemon ended is NOT replayed: send your message again if you still want it.';

// The texts live with the panel that shows them (BgAttach).
export { BG_NO_INTERRUPT, BG_NO_MODE };


/**
 * What the header adds for a session launched from agent-manager: its host and state, then the actions that fit its state (Interrupt a running turn, Stop a
 * live Web session, Resume an interrupted or exited one, Forget an ended one, the permission mode of a live Web session). Every action is one request through
 * the module (CSRF checked); a refusal is written under the buttons with its hint. Renders nothing for a discovered session.
 */
export function OwnedBar({ session, onChange, onForgotten, inline }: OwnedBarProps) {
  const owned = isOwned(session);
  const { dto, error: readError, refresh } = useOwnedSession(session.sessionId, session.ownedState, owned && (session.host === 'stream-json' || session.host === 'bg'));
  const [busy, setBusy] = useState(false);
  // Which button started the running request: that one shows the spinner (the others are only off).
  const [working, setWorking] = useState<'interrupt' | 'resume' | 'stop' | undefined>(undefined);
  // The composer says which action runs and pauses Send until it ends (success or failure).
  useReportOwnedAction('bar', working);
  const [pending, setPending] = useState<Pending | undefined>(undefined);
  const [dialogError, setDialogError] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  // The `at` of the error result the user dismissed: a later error (another `at`) shows again.
  const [dismissedAt, setDismissedAt] = useState<number | undefined>(undefined);
  // The daemon is known to be down: Stop, Resume, Interrupt and Forget are off with the reason and the fix, instead of a click that fails.
  const daemonDown = useDaemonDown();
  // A phone: the attach card and the explanations of a background session become one row with a details toggle.
  const narrow = useMediaQuery('(max-width: 639px)');
  // The one-line header (inline) and a narrow screen both show the terminal command as one row; the wide stand-alone bar keeps the card.
  const bgCompact = narrow || inline !== undefined;
  if (!owned) {
    return null;
  }

  const id = encodeURIComponent(session.sessionId);
  const bg = isBgOwned(session);
  const liveBg = isLiveBg(session);
  const liveWeb = isLiveWeb(session);
  const live = liveWeb || liveBg;
  const tool = session.tool;
  const ended = session.ownedState === 'interrupted' || session.ownedState === 'exited';
  // A terminal of another tool is not observed, so it never reads as ended: Forget is offered for it on its own (the entry only; the terminal keeps running).
  const forgettable = ended || tool !== undefined;
  const resumable = dto?.resumable === true;
  // A Web turn that ended in an error (a refused model, an API error): until a later result is not an error, it is the first thing the user needs.
  const lastError = session.host === 'stream-json' && dto !== undefined ? lastResultNotice(dto) : undefined;
  const leftover = dto?.leftoverPid;

  const closeDialog = (): void => {
    setPending(undefined);
    setDialogError('');
  };

  // The dsl-ui dialog reports every way of saying no (Cancel, Escape, the backdrop) as open = false, never while busy.
  const closeOnNo = (open: boolean): void => {
    if (!open) {
      closeDialog();
    }
  };

  /** Runs one request; a failure goes where the user looks (the dialog when one is open, else under the buttons). */
  const run = async <T,>(work: () => Promise<{ ok: true; value: T } | { ok: false; text: string }>, accept: (value: T) => string | undefined): Promise<boolean> => {
    setBusy(true);
    setError('');
    setNote('');
    setDialogError('');
    const result = await work();
    setBusy(false);
    setWorking(undefined);
    if (!result.ok) {
      (pending === undefined ? setError : setDialogError)(result.text);
      return false;
    }
    const failure = accept(result.value);
    if (failure !== undefined) {
      (pending === undefined ? setError : setDialogError)(failure);
      return false;
    }
    return true;
  };

  const takeSession = (value: OwnedSessionResponse): OwnedSessionDto | undefined => (value.ok ? value.session : undefined);

  const interrupt = async (): Promise<void> => {
    setWorking('interrupt');
    const done = await run(
      () => requestJson<OwnedInterruptResponse>(`/owned/${id}/interrupt`, { method: 'POST' }),
      (value) => (value.ok ? undefined : failureText(value, 200)),
    );
    if (done) {
      setNote('The running turn was interrupted.');
      refresh();
    }
  };

  const stop = async (): Promise<void> => {
    setWorking('stop');
    let stopped: OwnedSessionDto | undefined;
    const done = await run(
      () => requestJson<OwnedSessionResponse>(`/owned/${id}/stop`, { method: 'POST' }),
      (value) => {
        stopped = takeSession(value);
        return stopped === undefined ? failureText(value, 200) : undefined;
      },
    );
    if (done && stopped !== undefined) {
      closeDialog();
      onChange({ kind: 'updated', session: stopped });
      refresh();
      setNote('The session was stopped.');
    }
  };

  const resume = async (): Promise<void> => {
    setWorking('resume');
    let resumed: OwnedSessionDto | undefined;
    const done = await run(
      () => requestJson<OwnedSessionResponse>(`/owned/${id}/resume`, { method: 'POST', ...(leftover === undefined ? {} : { body: { acknowledgeLeftover: true } }) }),
      (value) => {
        resumed = takeSession(value);
        return resumed === undefined ? failureText(value, 200) : undefined;
      },
    );
    if (done && resumed !== undefined) {
      closeDialog();
      onChange({ kind: 'updated', session: resumed });
      refresh();
      setNote(bg ? 'The session was restarted with claude respawn: its conversation comes back.' : 'The session was resumed. Send your message again if the lost turn still matters.');
    }
  };

  const forget = async (): Promise<void> => {
    const done = await run(
      () => requestJson<OwnedForgetResponse>(`/owned/${id}/forget`, { method: 'POST' }),
      (value) => (value.ok ? undefined : failureText(value, 200)),
    );
    if (done) {
      closeDialog();
      onChange({ kind: 'forgotten', id: session.sessionId });
      onForgotten();
    }
  };

  const setMode = async (mode: string): Promise<void> => {
    const done = await run(
      () => requestJson<OwnedPermissionModeResponse>(`/owned/${id}/permission-mode`, { method: 'POST', body: { mode } }),
      (value) => (value.ok ? undefined : failureText(value, 200)),
    );
    if (done) {
      closeDialog();
      setNote(`The permission mode is now ${mode}.`);
      refresh();
    }
  };

  const mode = dto?.permissionMode ?? '';
  const modeOptions = PERMISSION_MODE_OPTIONS.filter((option) => option.value !== '');
  const unknownMode = mode !== '' && !modeOptions.some((option) => option.value === mode);

  const modeSelect = (
    <label className={MODE_LABEL}>
      Mode
      <CompactSelect
        ariaLabel="Permission mode"
        size="sm"
        value={mode}
        disabled={busy || dto === undefined || daemonDown}
        // YOLO is never one click: the confirmation says what it lifts before anything is sent.
        onChange={(next) => (isRiskyMode(next) ? setPending('yolo') : void setMode(next))}
        options={[
          ...(mode === '' ? [{ value: '', label: '(not reported)' }] : []),
          ...(unknownMode ? [{ value: mode, label: mode }] : []),
          ...modeOptions.map((option) => ({ value: option.value, label: option.label })),
        ]}
      />
      {isRiskyMode(mode) ? (
        <span data-yolo-active="" className={YOLO_MARK}>
          YOLO
        </span>
      ) : null}
    </label>
  );
  // The one-line header (inline): the same actions as icon buttons in the header line (rendered into its slot), the permission mode in a thin row under it.
  const iconControls = (
    <>
      <HostBadge session={session} textOnly />
      {/* The header line already says Working or Needs you: the chip only adds what it does not say. */}
      <OwnedStateChip session={session} compact ended={{ exit: dto?.exit, resumable }} />
      {liveWeb && session.ownedState === 'running' ? <IconButton aria-label="Interrupt" icon={<Square aria-hidden="true" className="h-4 w-4" />} loading={working === 'interrupt'} disabled={busy || daemonDown} {...(daemonDown ? { disabledReason: DAEMON_DOWN_REASON } : {})} onClick={() => void interrupt()} /> : null}
      {live ? <IconButton aria-label="Stop" tooltip="Stop this session" icon={<Square aria-hidden="true" className={STOP_GLYPH} />} disabled={busy || daemonDown} {...(daemonDown ? { disabledReason: DAEMON_DOWN_REASON } : {})} onClick={() => setPending('stop')} /> : null}
      <SwitchAction session={session} disabled={busy} onChange={onChange} onNote={setNote} onError={setError} compact />
      {ended && resumable ? <IconButton aria-label={leftover === undefined ? (bg ? 'Resume (claude respawn)' : 'Resume') : 'Resume anyway'} tooltip={leftover === undefined ? (bg ? 'Resume this session (claude respawn)' : 'Resume this session') : 'Resume although a claude process may still run'} icon={<CircleFadingPlay aria-hidden="true" className={RESUME_GLYPH} />} loading={working === 'resume'} disabled={busy || daemonDown} {...(daemonDown ? { disabledReason: DAEMON_DOWN_REASON } : {})} onClick={() => (leftover === undefined ? void resume() : setPending('resume'))} /> : null}
      {forgettable ? <IconButton aria-label="Forget" icon={<Trash2 aria-hidden="true" className="h-4 w-4" />} disabled={busy || daemonDown} {...(daemonDown ? { disabledReason: DAEMON_DOWN_REASON } : {})} onClick={() => setPending('forget')} /> : null}
    </>
  );

  return (
    <div data-owned-bar="" className="mt-1.5 flex flex-col gap-1.5">
      {session.ownedState === 'interrupted' ? (
        <Banner variant="warning">
          <p className="font-medium">This session was interrupted: the daemon that ran it ended while it was live.</p>
          {/* The daemon's own note says the same in its words; the fixed text only fills in while it is not known yet. */}
          {dto?.note !== undefined && dto.note !== '' ? <p>{dto.note}</p> : dto === undefined || resumable ? <p>{RESUME_TEXT}</p> : null}
        </Banner>
      ) : null}
      {session.switchFailure !== undefined && !session.alive ? (
        <Banner variant="warning">
          <p className="font-medium">{`The last hand-over to ${session.switchFailure.target === 'hc' ? 'Terminal' : 'Web'} failed after the old host was stopped.`}</p>
          <p>{session.switchFailure.reason}</p>
          <p>Nothing runs now. Use the Start button to try again on that host.</p>
        </Banner>
      ) : null}
      {lastError !== undefined && dismissedAt !== dto?.lastResult?.at ? (
        <NoticeList ariaLabel="Last result">
          <NoticeRow {...noticeRowProps(lastError, () => setDismissedAt(dto?.lastResult?.at))} />
        </NoticeList>
      ) : null}
      {session.ownedState === 'exited' && dto?.exit !== undefined ? (
        <Banner variant="info">
          <p>{endedBannerText(dto.exit, resumable)}</p>
          {dto.exit.stderrTail !== '' ? <pre className={STDERR_TAIL}>{dto.exit.stderrTail}</pre> : null}
        </Banner>
      ) : null}
      {session.ownedState === 'exited' && dto !== undefined && !resumable && dto.note !== undefined && dto.note !== '' ? <Banner variant="info">{dto.note}</Banner> : null}
      {readError !== '' && (session.host === 'stream-json' || bg) ? <Banner variant="warning">{`The daemon record of this session could not be read, so some actions may be missing. ${readError}`}</Banner> : null}

      {tool !== undefined && session.toolNote !== undefined && session.toolNote !== '' ? (
        session.toolLink === 'error' ? (
          <div data-tool-link-error="">
            <Banner variant="warning">
              <p data-tool-note="">{session.toolNote}</p>
            </Banner>
          </div>
        ) : (
          <p data-tool-note="" className="text-xs text-muted">
            {session.toolNote}
          </p>
        )
      ) : null}
      {bg && dto?.observeError !== undefined ? <Banner variant="warning">{`The daemon could not read the state of background sessions (claude agents --json), so the state shown may be stale: ${dto.observeError}`}</Banner> : null}
      {liveBg ? <BgAttach command={dto?.attachCommand} waitingFor={session.ownedState === 'requires_action' ? (dto?.waitingFor ?? 'prompt') : undefined} permissionMode={dto?.permissionMode} compact={bgCompact} /> : null}

      {inline === undefined ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <HostBadge session={session} />
          <OwnedStateChip session={session} />
          {dto?.model !== undefined ? <span className="text-xs text-muted">{`launched with model ${dto.model}`}</span> : null}
          {liveWeb && session.ownedState === 'running' ? (
            <ButtonAction variant="secondary" size="sm" loading={working === 'interrupt'} disabled={busy || daemonDown} {...(daemonDown ? { disabledReason: DAEMON_DOWN_REASON } : {})} onClick={() => void interrupt()} icon={<Square aria-hidden="true" className="h-3.5 w-3.5" />} label="Interrupt" />
          ) : null}
          {liveBg ? (
            <ButtonAction variant="secondary" size="sm" disabled disabledReason={BG_NO_INTERRUPT} icon={<Square aria-hidden="true" className="h-3.5 w-3.5" />} label="Interrupt" />
          ) : null}
          {live ? (
            <ButtonAction variant="danger-outline" size="sm" disabled={busy || daemonDown} {...(daemonDown ? { disabledReason: DAEMON_DOWN_REASON } : {})} onClick={() => setPending('stop')} icon={<CircleStop aria-hidden="true" className="h-3.5 w-3.5" />} label="Stop" />
          ) : null}
          <SwitchAction session={session} disabled={busy} onChange={onChange} onNote={setNote} onError={setError} />
          {ended && resumable ? (
            <ButtonAction
              variant="primary"
              size="sm"
              loading={working === 'resume'}
              disabled={busy || daemonDown}
              {...(daemonDown ? { disabledReason: DAEMON_DOWN_REASON } : {})}
              onClick={() => (leftover === undefined ? void resume() : setPending('resume'))}
              icon={<CircleFadingPlay aria-hidden="true" className="h-3.5 w-3.5" />}
              label={leftover === undefined ? (bg ? 'Resume (claude respawn)' : 'Resume') : 'Resume anyway'}
            />
          ) : null}
          {forgettable ? <IconButton icon={<Trash2 aria-hidden="true" className="h-3.5 w-3.5" />} aria-label="Forget" disabled={busy || daemonDown} {...(daemonDown ? { disabledReason: DAEMON_DOWN_REASON } : {})} onClick={() => setPending('forget')} /> : null}
          {liveWeb ? modeSelect : null}
        </div>
      ) : (
        <>
          {inline.slot === null ? null : createPortal(<Scope>{iconControls}</Scope>, inline.slot)}
          {liveWeb ? <div data-owned-mode="" className={MODE_ROW}>{modeSelect}</div> : null}
        </>
      )}

      {daemonDown && (ended || liveBg) ? (
        <div data-daemon-down="" className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {MOVE_DAEMON_DOWN}
          <StartDaemon size="sm" />
        </div>
      ) : null}

      {liveBg && !bgCompact ? <BgLimits permissionMode={dto?.permissionMode} /> : null}

      {note !== '' ? (
        <p role="status" className="text-sm text-muted">
          {note}
        </p>
      ) : null}
      {error !== '' ? (
        <Banner
          variant="danger"
          action={
            <ButtonAction variant="secondary" size="sm" label="Dismiss" onClick={() => setError('')} />
          }
        >
          {error}
        </Banner>
      ) : null}

      {pending === 'stop' ? (
        <ConfirmDialog
          open
          title="Stop this session?"
          confirmLabel="Stop the session"
          confirmVariant="danger"
          busy={busy}
          error={dialogError}
          onConfirm={() => void stop()}
          onOpenChange={closeOnNo}
          message={
            <>
          {bg ? (
            <>
              <span className={DIALOG_PARA}>The session ends: agent-manager runs claude stop for it, so the supervisor stops its process and a turn that is running stops with it.</span>
              <span className={DIALOG_PARA}>The conversation is kept. The session stays in the list as exited, and Resume restarts it with claude respawn.</span>
            </>
          ) : (
            <>
              <span className={DIALOG_PARA}>The session ends: its claude process is stopped, and a turn that is running stops with it.</span>
              <span className={DIALOG_PARA}>The conversation stays on disk. The session stays in the list as exited, and you can resume it from here.</span>
            </>
          )}
        </>
          }
        />
      ) : null}
      {pending === 'resume' ? (
        <ConfirmDialog
          open
          title="Resume although a claude process may still run?"
          confirmLabel="Resume anyway"
          confirmVariant="danger"
          busy={busy}
          error={dialogError}
          onConfirm={() => void resume()}
          onOpenChange={closeOnNo}
          message={
            <>
          <span className={DIALOG_PARA}>{`A claude process of the old daemon (pid ${String(leftover)}) may still be alive for this session. Resuming starts a second one on the same conversation.`}</span>
          <span className={DIALOG_PARA}>Check that the process is gone (Task Manager, or ps) before you go on.</span>
          <span className={DIALOG_PARA}>{RESUME_TEXT}</span>
        </>
          }
        />
      ) : null}
      {pending === 'yolo' ? (
        <ConfirmDialog
          open
          title="Turn YOLO on for this session?"
          confirmLabel="Turn YOLO on"
          confirmVariant="danger"
          busy={busy}
          error={dialogError}
          onConfirm={() => void setMode('bypassPermissions')}
          onOpenChange={closeOnNo}
          message={
            <>
          <span className={DIALOG_PARA}>{YOLO_WARNING}</span>
          <span className={DIALOG_PARA}>You can leave YOLO from this same list; what ran in the meantime cannot be undone from here.</span>
        </>
          }
        />
      ) : null}
      {pending === 'forget' ? (
        <ConfirmDialog
          open
          title={tool === undefined ? 'Forget this session?' : 'Forget this entry?'}
          confirmLabel="Forget it"
          confirmVariant="danger"
          busy={busy}
          error={dialogError}
          onConfirm={() => void forget()}
          onOpenChange={closeOnNo}
          message={
            <>
          {tool !== undefined ? <span className={DIALOG_PARA}>{`The entry leaves the list. The ${TOOL_LABEL[tool]} terminal keeps running: close it with hc kill if you do not need it. Its session stays in the files of ${TOOL_LABEL[tool]}.`}</span> : bg ? <span className={DIALOG_PARA}>The session leaves the list, and agent-manager runs claude rm for it: it is also removed from the Claude Code supervisor (and from claude agents), with the worktree Claude Code made for it when that is safe to delete. It can no longer be resumed from here.</span> : <span className={DIALOG_PARA}>The session leaves the list and the daemon forgets it, so it can no longer be resumed from here.</span>}
          {tool === undefined ? <span className={DIALOG_PARA}>The transcript file of Claude Code stays on disk.</span> : null}
        </>
          }
        />
      ) : null}
    </div>
  );
}
