import { ButtonAction, ConfirmDialog, IconButton, Tooltip, Text, HorizontalStack, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { runAction } from '#dsl-components/data/http.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import type { AgentRow } from '#dsl-components/data/types.js';
import { MOVE_DAEMON_DOWN, moveTipRows, SETTLING_FIX, switchViewOf } from '#dsl-components/logic/forms/adoptSwitch.js';
import type { SwitchView } from '#dsl-components/logic/forms/adoptSwitch.js';
import type { OwnedSessionDto, OwnedSwitchResponse } from '#dsl-components/shared.js';
import { prose } from '#dsl-components/logic/log/prose.js';
import { StartDaemon } from '#dsl-components/launch/daemon/StartDaemon.js';
import { useDaemonDown } from '../DaemonState.js';
import { HandOverIcon } from './HandOverIcon.js';
import { useReportOwnedAction } from '../session/OwnedAction.js';
import { ReasonList } from './ReasonList.js';

import type { OwnedChange } from '#dsl-components/workspace/state/useOwnedRows.js';

const DAEMON_DOWN_TITLE = 'The agent-manager daemon is not running, so the session cannot be handed over. Use the "Start the daemon" button of the New session dialog.';

export interface SwitchActionProps {
  session: AgentRow;
  disabled: boolean;
  /** The daemon's answer: the list shows the session on its new host at once. */
  onChange: (change: OwnedChange) => void;
  /** What the user must read after a successful hand-over (where it runs now, what stays to know). */
  onNote: (text: string) => void;
  /** A refusal that is not a question for the user (an untrusted folder, a daemon that is down): shown under the buttons with its hint. */
  onError: (text: string) => void;
  /** The one-line header: an icon button coloured by the readiness (its words are the accessible name and the tooltip); the badge and the daemon line are the header's. */
  compact?: boolean;
}


function movedText(dto: OwnedSessionDto, target: SwitchView['target'], notes: readonly string[]): string {
  const where = target === 'hc' ? `as a Terminal session (herdr-core terminal ${dto.hcAddress ?? 'address unknown'})` : 'as a Web session';
  const terminalHelp = target === 'hc' && dto.hcAddress !== undefined ? [`Look at it with hc read ${dto.hcAddress}; to close it, run hc kill ${dto.hcAddress} then hc rm ${dto.hcAddress}.`] : [];
  return [`The session was handed over and now runs ${where}: same session id, same conversation.`, ...terminalHelp, ...notes].join(' ');
}

/**
 * The hand-over button of an owned session: Web <-> herdr-core terminal, same session id and conversation. Free = it hands over at once; busy or unknown = its name says
 * what is interrupted, and a click opens a dialog that lists the reasons (the "Hand over anyway" button is the only thing that sends `force`). The daemon
 * recomputes the readiness: when it finds the session not free after all, the dialog opens with ITS reasons, whatever the page showed. The button is a plain muted icon: its
 * glyph changes in a part with the readiness ; at most a small part of it takes a tone, never the button, never a pill.
 */
export function SwitchAction({ session, disabled, onChange, onNote, onError, compact = false }: SwitchActionProps) {
  const view = switchViewOf(session);
  const [open, setOpen] = useState(false);
  const [serverText, setServerText] = useState('');
  const [sending, setSending] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const daemonDown = useDaemonDown();
  const actions = useFeedActions();
  // The composer says a hand-over is running and pauses Send while the daemon moves the session.
  useReportOwnedAction('switch', sending ? (view?.target === 'hc' ? 'handover-terminal' : 'handover-web') : undefined);
  if (view === undefined) {
    return null;
  }
  const baseLabel = view.label.replace(/ \(.*\)$/, '');

  const send = async (force: boolean): Promise<void> => {
    setSending(true);
    setDialogError('');
    onError('');
    const result = await runAction<OwnedSwitchResponse>(() => actions.switchOwned({ id: session.sessionId, target: view.target, force }));
    setSending(false);
    if (!result.ok) {
      if (!force && (result.code === 'switch-not-ready' || result.code === 'switch-draft')) {
        // The daemon found something the page did not show: its words are the reasons, and the user decides.
        setServerText(result.text);
        setOpen(true);
        return;
      }
      (open ? setDialogError : onError)(result.text);
      return;
    }
    if (!result.value.ok) {
      const { message, hint } = result.value.error;
      const text = `${message}${hint === '' ? '' : `. ${hint}`}`;
      (open ? setDialogError : onError)(text);
      return;
    }
    setOpen(false);
    setServerText('');
    onChange({ kind: 'updated', session: result.value.session });
    onNote(movedText(result.value.session, view.target, result.value.notes));
  };

  const click = (): void => {
    if (view.needsConfirm) {
      setServerText('');
      setDialogError('');
      setOpen(true);
      return;
    }
    void send(false);
  };

  const close = (): void => {
    setOpen(false);
    setServerText('');
    setDialogError('');
  };

  const unknown = view.readiness === 'unknown' && serverText === '';
  const dialog = open ? (
    <ConfirmDialog
      open
      title={unknown ? `${baseLabel} without knowing what runs?` : `${baseLabel} while something runs?`}
      confirmLabel="Hand over anyway"
      confirmVariant="danger"
      busy={sending}
      error={dialogError}
      onConfirm={() => void send(true)}
      onOpenChange={(next) => {
        if (!next) {
          close();
        }
      }}
      message={
        <VerticalStack gap="gap-3">
          {serverText === '' ? <ReasonList reasons={view.reasons} /> : <Text text={prose(serverText)} />}
          {view.settling && serverText === '' ? <Text text={`${SETTLING_FIX} Or hand over now: it is treated as busy.`} /> : null}
          {view.needs.map((need) => (
            <Text key={need} text={need} />
          ))}
          <Text text="The session keeps its id and its conversation; only what is listed above is lost." />
          <Text text="agent-manager checks again when you confirm: if the session changed meanwhile, you see the new list instead." tone="muted" size="xs" />
        </VerticalStack>
      }
    />
  ) : null;
  if (compact) {
    // The one-line header: a plain muted icon button. Its glyph says the readiness in a part, its accessible name and its tooltip say it in words:
    // the headline, then one row per kind of thing that is interrupted with its count (the whole reasons are in the confirmation).
    const tipRows = daemonDown ? [] : moveTipRows(view.reasons);
    const title = daemonDown ? DAEMON_DOWN_TITLE : tipRows.length === 0 ? `${view.label}. ${view.title}` : `${baseLabel}: click to review what it interrupts`;
    const name = view.readiness === 'free' ? `${view.label}: nothing is running` : view.label;
    const off = disabled || sending || daemonDown;
    return (
      <>
        {tipRows.length === 0 ? (
          <HorizontalStack as="span" gap="gap-0" data-adopt-button="" data-readiness={view.readiness}>
            <IconButton variant="ghost" aria-label={name} tooltip={title} loading={sending} disabled={off} onClick={click} icon={<HandOverIcon state={view.readiness} target={view.target} />} />
          </HorizontalStack>
        ) : (
          <Tooltip content={title} rows={tipRows} maxWidth="sm">
            <HorizontalStack as="span" gap="gap-0" data-adopt-button="" data-readiness={view.readiness}>
              <IconButton variant="ghost" aria-label={name} title="" loading={sending} disabled={off} onClick={click} icon={<HandOverIcon state={view.readiness} target={view.target} />} />
            </HorizontalStack>
          </Tooltip>
        )}
        {dialog}
      </>
    );
  }
  return (
    <>
      <Tooltip content={daemonDown ? DAEMON_DOWN_TITLE : view.title}>
        <HorizontalStack as="span" gap="gap-0" data-adopt-button="" data-readiness={view.readiness}>
          <ButtonAction variant="secondary" size="sm" loading={sending} disabled={disabled || sending || daemonDown} onClick={click} icon={<HandOverIcon state={view.readiness} target={view.target} />} label={view.label} />
        </HorizontalStack>
      </Tooltip>
      {daemonDown ? (
        <VerticalStack gap="gap-2">
          <HorizontalStack gap="gap-2" align="items-center" wrap>
            <Text text={MOVE_DAEMON_DOWN} size="xs" tone="muted" />
            <StartDaemon size="sm" />
          </HorizontalStack>
        </VerticalStack>
      ) : null}
      {dialog}
    </>
  );
}
