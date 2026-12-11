import { Banner, ButtonAction, IconButton } from '@wadeck-app/dsl-ui';
import { CircleFadingPlay, CircleStop, Square, Trash2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Scope } from '../ui/Scope.js';
import type { AgentRow } from '../data/types.js';
import { MOVE_DAEMON_DOWN } from '../logic/adoptSwitch.js';
import { isBgOwned, isLiveBg, isLiveWeb, isOwned } from '../logic/owned.js';
import { useMediaQuery } from '../ui/hooks.js';
import { BgAttach } from './BgAttach.js';
import { BG_NO_INTERRUPT, BG_NO_MODE, BgLimits } from './BgLimits.js';
import { HostBadge } from './OwnedChips.js';
import { OwnedBarDialogs } from './OwnedBarDialogs.js';
import { OwnedModeSelect } from './OwnedModeSelect.js';
import { OwnedNotices } from './OwnedNotices.js';
import { OwnedStateChip } from './OwnedStateChip.js';
import { StartDaemon } from '../launch/StartDaemon.js';
import { DAEMON_DOWN_REASON, useDaemonDown } from './DaemonState.js';
import { SwitchAction } from './SwitchAction.js';
import { useOwnedRequests } from './useOwnedRequests.js';
import { useOwnedSession } from './useOwnedSession.js';
import type { OwnedChange } from '../workspace/useOwnedRows.js';

// The header icon glyphs say what they do by colour: Stop is red, Resume is blue (Interrupt shares the square glyph and stays uncoloured).
const STOP_GLYPH = 'h-4 w-4 text-danger-text';
const RESUME_GLYPH = 'h-4 w-4 text-hue-blue';
// The longest mode label ("default: ask before each tool") fits whole; on a phone the select shrinks to the row instead of overflowing.
const MODE_ROW = 'max-w-full [&_select]:max-w-full';

export interface OwnedBarProps {
  session: AgentRow;
  /** A change the daemon confirmed: the list shows it before the next poll. */
  onChange: (change: OwnedChange) => void;
  /** The session was forgotten: the page leaves its detail. */
  onForgotten: () => void;
  /** The one-line header: the controls go into `slot` as icon buttons (nothing is drawn until the header gave its slot), and the notices stay here. Absent: the controls row of the detailed header. */
  inline?: { slot: HTMLElement | null };
}

// The texts live with the panel that shows them (BgAttach, ownedTexts).
export { BG_NO_INTERRUPT, BG_NO_MODE };
export { RESUME_TEXT } from './ownedTexts.js';

/**
 * What the header adds for a session launched from agent-manager: its host and state, then the actions that fit its state (Interrupt a running turn, Stop a
 * live Web session, Resume an interrupted or exited one, Forget an ended one, the permission mode of a live Web session). Every action is one request through
 * the module (CSRF checked); a refusal is written under the buttons with its hint. Renders nothing for a discovered session.
 */
export function OwnedBar({ session, onChange, onForgotten, inline }: OwnedBarProps) {
  const owned = isOwned(session);
  const { dto, error: readError, refresh } = useOwnedSession(session.sessionId, session.ownedState, owned && (session.host === 'stream-json' || session.host === 'bg'));
  const bg = isBgOwned(session);
  const leftover = dto?.leftoverPid;
  const requests = useOwnedRequests({ session, bg, leftover, refresh, onChange, onForgotten });
  const { busy, working, setPending, error, setError, note, setNote } = requests;
  // The daemon is known to be down: Stop, Resume, Interrupt and Forget are off with the reason and the fix, instead of a click that fails.
  const daemonDown = useDaemonDown();
  // A phone: the attach card and the explanations of a background session become one row with a details toggle.
  const narrow = useMediaQuery('(max-width: 639px)');
  // The one-line header (inline) and a narrow screen both show the terminal command as one row; the wide stand-alone bar keeps the card.
  const bgCompact = narrow || inline !== undefined;
  if (!owned) {
    return null;
  }

  const liveBg = isLiveBg(session);
  const liveWeb = isLiveWeb(session);
  const live = liveWeb || liveBg;
  const tool = session.tool;
  const ended = session.ownedState === 'interrupted' || session.ownedState === 'exited';
  // A terminal of another tool is not observed, so it never reads as ended: Forget is offered for it on its own (the entry only; the terminal keeps running).
  const forgettable = ended || tool !== undefined;
  const resumable = dto?.resumable === true;
  // The same props on every button that needs the daemon: off, with the reason and the fix.
  const needsDaemon = { disabled: busy || daemonDown, ...(daemonDown ? { disabledReason: DAEMON_DOWN_REASON } : {}) };
  const resumeLabel = leftover === undefined ? (bg ? 'Resume (claude respawn)' : 'Resume') : 'Resume anyway';
  const onResume = (): void => (leftover === undefined ? void requests.resume() : setPending('resume'));

  const modeSelect = <OwnedModeSelect mode={dto?.permissionMode ?? ''} disabled={busy || dto === undefined || daemonDown} onRisky={() => setPending('yolo')} onPick={(next) => void requests.setMode(next)} />;
  // The one-line header (inline): the same actions as icon buttons in the header line (rendered into its slot), the permission mode in a thin row under it.
  const iconControls = (
    <>
      <HostBadge session={session} textOnly />
      {/* The header line already says Working or Needs you: the chip only adds what it does not say. */}
      <OwnedStateChip session={session} compact ended={{ exit: dto?.exit, resumable }} />
      {liveWeb && session.ownedState === 'running' ? <IconButton aria-label="Interrupt" icon={<Square aria-hidden="true" className="h-4 w-4" />} loading={working === 'interrupt'} {...needsDaemon} onClick={() => void requests.interrupt()} /> : null}
      {live ? <IconButton aria-label="Stop" tooltip="Stop this session" icon={<Square aria-hidden="true" className={STOP_GLYPH} />} {...needsDaemon} onClick={() => setPending('stop')} /> : null}
      <SwitchAction session={session} disabled={busy} onChange={onChange} onNote={setNote} onError={setError} compact />
      {ended && resumable ? (
        <IconButton aria-label={resumeLabel} tooltip={leftover === undefined ? (bg ? 'Resume this session (claude respawn)' : 'Resume this session') : 'Resume although a claude process may still run'} icon={<CircleFadingPlay aria-hidden="true" className={RESUME_GLYPH} />} loading={working === 'resume'} {...needsDaemon} onClick={onResume} />
      ) : null}
      {forgettable ? <IconButton aria-label="Forget" icon={<Trash2 aria-hidden="true" className="h-4 w-4" />} {...needsDaemon} onClick={() => setPending('forget')} /> : null}
    </>
  );

  return (
    <div data-owned-bar="" className="mt-1.5 flex flex-col gap-1.5">
      <OwnedNotices session={session} dto={dto} resumable={resumable} readError={readError} bg={bg} />
      {liveBg ? <BgAttach command={dto?.attachCommand} waitingFor={session.ownedState === 'requires_action' ? (dto?.waitingFor ?? 'prompt') : undefined} permissionMode={dto?.permissionMode} compact={bgCompact} /> : null}

      {inline === undefined ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <HostBadge session={session} />
          <OwnedStateChip session={session} />
          {dto?.model !== undefined ? <span className="text-xs text-muted">{`launched with model ${dto.model}`}</span> : null}
          {liveWeb && session.ownedState === 'running' ? (
            <ButtonAction variant="secondary" size="sm" loading={working === 'interrupt'} {...needsDaemon} onClick={() => void requests.interrupt()} icon={<Square aria-hidden="true" className="h-3.5 w-3.5" />} label="Interrupt" />
          ) : null}
          {liveBg ? <ButtonAction variant="secondary" size="sm" disabled disabledReason={BG_NO_INTERRUPT} icon={<Square aria-hidden="true" className="h-3.5 w-3.5" />} label="Interrupt" /> : null}
          {live ? <ButtonAction variant="danger-outline" size="sm" {...needsDaemon} onClick={() => setPending('stop')} icon={<CircleStop aria-hidden="true" className="h-3.5 w-3.5" />} label="Stop" /> : null}
          <SwitchAction session={session} disabled={busy} onChange={onChange} onNote={setNote} onError={setError} />
          {ended && resumable ? <ButtonAction variant="primary" size="sm" loading={working === 'resume'} {...needsDaemon} onClick={onResume} icon={<CircleFadingPlay aria-hidden="true" className="h-3.5 w-3.5" />} label={resumeLabel} /> : null}
          {forgettable ? <IconButton icon={<Trash2 aria-hidden="true" className="h-3.5 w-3.5" />} aria-label="Forget" {...needsDaemon} onClick={() => setPending('forget')} /> : null}
          {liveWeb ? modeSelect : null}
        </div>
      ) : (
        <>
          {inline.slot === null ? null : createPortal(<Scope>{iconControls}</Scope>, inline.slot)}
          {liveWeb ? (
            <div data-owned-mode="" className={MODE_ROW}>
              {modeSelect}
            </div>
          ) : null}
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
        <Banner variant="danger" action={<ButtonAction variant="secondary" size="sm" label="Dismiss" onClick={() => setError('')} />}>
          {error}
        </Banner>
      ) : null}

      <OwnedBarDialogs
        pending={requests.pending}
        bg={bg}
        tool={tool}
        leftover={leftover}
        busy={busy}
        error={requests.dialogError}
        onOpenChange={requests.closeOnNo}
        onStop={() => void requests.stop()}
        onResume={() => void requests.resume()}
        onYolo={() => void requests.setMode('bypassPermissions')}
        onForget={() => void requests.forget()}
      />
    </div>
  );
}
