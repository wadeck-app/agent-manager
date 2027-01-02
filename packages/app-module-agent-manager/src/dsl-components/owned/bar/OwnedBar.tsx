import { Banner, ButtonAction, HorizontalStack, IconButton, Portal, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '#dsl-components/data/types.js';
import { MOVE_DAEMON_DOWN } from '#dsl-components/logic/forms/adoptSwitch.js';
import { isBgOwned, isLiveBg, isLiveWeb, isOwned } from '#dsl-components/logic/owned.js';
import { useMediaQuery } from '#dsl-components/ui/hooks.js';
import { BgAttach } from './BgAttach.js';
import { BG_NO_INTERRUPT, BG_NO_MODE, BgLimits } from './BgLimits.js';
import { HostBadge } from './OwnedChips.js';
import { OwnedBarDialogs } from './OwnedBarDialogs.js';
import { OwnedModeSelect } from './OwnedModeSelect.js';
import { OwnedNotices } from './OwnedNotices.js';
import { OwnedStateChip } from './OwnedStateChip.js';
import { StartDaemon } from '#dsl-components/launch/daemon/StartDaemon.js';
import { DAEMON_DOWN_REASON, useDaemonDown } from '../DaemonState.js';
import { SwitchAction } from '../handover/SwitchAction.js';
import { useOwnedRequests } from '../session/useOwnedRequests.js';
import { useOwnedSession } from '../session/useOwnedSession.js';
import type { OwnedChange } from '#dsl-components/workspace/state/useOwnedRows.js';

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
      {liveWeb && session.ownedState === 'running' ? <IconButton aria-label="Interrupt" icon="square" loading={working === 'interrupt'} {...needsDaemon} onClick={() => void requests.interrupt()} /> : null}
      {live ? <IconButton aria-label="Stop" tooltip="Stop this session" icon="power" {...needsDaemon} onClick={() => setPending('stop')} /> : null}
      <SwitchAction session={session} disabled={busy} onChange={onChange} onNote={setNote} onError={setError} compact />
      {ended && resumable ? (
        <IconButton aria-label={resumeLabel} tooltip={leftover === undefined ? (bg ? 'Resume this session (claude respawn)' : 'Resume this session') : 'Resume although a claude process may still run'} icon="play" loading={working === 'resume'} {...needsDaemon} onClick={onResume} />
      ) : null}
      {forgettable ? <IconButton aria-label="Forget" icon="trash" {...needsDaemon} onClick={() => setPending('forget')} /> : null}
    </>
  );

  return (
    <VerticalStack data-owned-bar="" gap="gap-1.5">
      <OwnedNotices session={session} dto={dto} resumable={resumable} readError={readError} bg={bg} />
      {liveBg ? <BgAttach command={dto?.attachCommand} waitingFor={session.ownedState === 'requires_action' ? (dto?.waitingFor ?? 'prompt') : undefined} permissionMode={dto?.permissionMode} compact={bgCompact} /> : null}

      {inline === undefined ? (
        <HorizontalStack wrap gapX="gap-2" gapY="gap-1.5" align="items-center">
          <HostBadge session={session} />
          <OwnedStateChip session={session} />
          {dto?.model !== undefined ? <Text text={`launched with model ${dto.model}`} size="xs" tone="muted" /> : null}
          {liveWeb && session.ownedState === 'running' ? (
            <ButtonAction variant="secondary" size="sm" loading={working === 'interrupt'} {...needsDaemon} onClick={() => void requests.interrupt()} icon="square" label="Interrupt" />
          ) : null}
          {liveBg ? <ButtonAction variant="secondary" size="sm" disabled disabledReason={BG_NO_INTERRUPT} icon="square" label="Interrupt" /> : null}
          {live ? <ButtonAction variant="danger-outline" size="sm" {...needsDaemon} onClick={() => setPending('stop')} icon="power" label="Stop" /> : null}
          <SwitchAction session={session} disabled={busy} onChange={onChange} onNote={setNote} onError={setError} />
          {ended && resumable ? <ButtonAction variant="primary" size="sm" loading={working === 'resume'} {...needsDaemon} onClick={onResume} icon="play" label={resumeLabel} /> : null}
          {forgettable ? <IconButton icon="trash" aria-label="Forget" {...needsDaemon} onClick={() => setPending('forget')} /> : null}
          {liveWeb ? modeSelect : null}
        </HorizontalStack>
      ) : (
        <>
          <Portal container={inline.slot}>{iconControls}</Portal>
          {liveWeb ? (
            <VerticalStack data-owned-mode="" gap="gap-0">
              {modeSelect}
            </VerticalStack>
          ) : null}
        </>
      )}

      {daemonDown && (ended || liveBg) ? (
        <HorizontalStack data-daemon-down="" wrap gap="gap-2" align="items-center">
          <Text text={MOVE_DAEMON_DOWN} size="xs" tone="muted" />
          <StartDaemon size="sm" />
        </HorizontalStack>
      ) : null}

      {liveBg && !bgCompact ? <BgLimits permissionMode={dto?.permissionMode} /> : null}

      {note !== '' ? (
        <Text live text={note} size="sm" tone="muted" />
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
    </VerticalStack>
  );
}
