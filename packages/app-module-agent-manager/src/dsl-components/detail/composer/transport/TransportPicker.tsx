import { ButtonAction, HorizontalStack, IconButton, Notice, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { useEffect, useRef, useState } from 'react';
import { actionFailureText, failureText, runAction } from '#dsl-components/detail/deps.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import type { ReplyDefaultTransportSetResponse, ReplyStatusOk, ReplyTransportSetResponse } from '#dsl-components/detail/deps.js';
import { PanelPopover } from '#dsl-components/detail/deps.js';
import { TransportRow } from './TransportRow.js';

export interface TransportPickerProps {
  sessionId: string;
  status: ReplyStatusOk | undefined;
  /** Ask for the reply status again (the server config changed). */
  onChanged: () => void;
  /** The popover opened or closed: the caller then asks the status with every transport probed (only the selected one is probed otherwise). */
  onOpenChange?: (open: boolean) => void;
}

/**
 * The transport of the composer: a small icon-only control (the name in use is in its accessible name) that opens a popover with every transport the module knows, how each delivers,
 * whether it works now (a short cause and fix when not; the whole text is behind Details), and the choices: use it here, make it the default, or follow the default again. The server config is the source of
 * truth: nothing is kept here, the status is asked again after a change. A refused change is written in the popover with its hint.
 */
export function TransportPicker({ sessionId, status, onChanged, onOpenChange }: TransportPickerProps) {
  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  useEffect(() => {
    if (openRef.current !== open) {
      openRef.current = open;
      onOpenChange?.(open);
    }
  }, [open, onOpenChange]);
  const actions = useFeedActions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selected = status?.transports.find((transport) => transport.selected);
  if (status === undefined || selected === undefined) {
    return null;
  }
  const iconName = selected.deliveredAs === 'typed' ? 'keyboard' : 'plug';

  const change = async (run: () => Promise<{ ok: true } | { ok: false; text: string }>): Promise<void> => {
    setBusy(true);
    setError('');
    const result = await run();
    setBusy(false);
    if (result.ok) {
      onChanged();
    } else {
      setError(result.text);
    }
  };
  const setSession = (transportId: string | null): Promise<void> =>
    change(async () => {
      // The page's `$actions.setSessionTransport`, sent by the shell fetcher (module CSRF token); runAction turns a rejection, or a call that was not sent, into the text shown in the popover.
      const result = await runAction<ReplyTransportSetResponse>(() => actions.setSessionTransport({ sessionId, transportId }));
      if (!result.ok) {
        return result;
      }
      return result.value.ok ? { ok: true } : { ok: false, text: failureText(result.value, 200) };
    });
  const setDefault = (transportId: string): Promise<void> =>
    change(async () => {
      // The page's `$actions.setDefaultTransport`, sent by the shell fetcher (module CSRF token): it rejects with the failure; the page also announces it (once, as a notification).
      let value: ReplyDefaultTransportSetResponse | undefined;
      try {
        value = (await actions.setDefaultTransport({ transportId })) as ReplyDefaultTransportSetResponse | undefined;
      } catch (error) {
        return { ok: false, text: actionFailureText(error) };
      }
      // `undefined`: the runner did not send it (a call of the same action was already running).
      if (value === undefined) {
        return { ok: false, text: 'The change was not sent: another change of the default transport is still running. Wait for it, then retry.' };
      }
      return value.ok ? { ok: true } : { ok: false, text: failureText(value, 200) };
    });

  const trigger = (
    <IconButton
      aria-label={`Transport: ${selected.transportId}`}
      aria-expanded={open}
      icon={iconName}
      size="icon"
    />
  );

  return (
    <VerticalStack as="div" data-transport-picker="" gap="gap-0">
      {/* While the popover is open the tooltip would sit on top of it: the button alone then. */}
      <PanelPopover
        trigger={open ? trigger : <Tooltip content={`Sent through the ${selected.transportId} transport: ${selected.deliveredAsText}. Click to change it.`}>{trigger}</Tooltip>}
        open={open}
        onOpenChange={setOpen}
        label="Transport"
        focusOnOpen="button:not([disabled])"
        side="top"
        align="end"
        // A fixed width (520px, never wider than the window): a panel sized by its content grew to the length of a long error text and ran off the viewport. The Notice wraps in it.
        width="lg"
      >
        <VerticalStack gap="gap-2" padding="sm">
          <Tooltip content="The setting is kept by the module, the same as the transport command of the CLI.">
            <Text text="How replies reach this session" size="xs" tone="muted" />
          </Tooltip>
          {error !== '' ? (
            <Notice label={error} variant="danger" />
          ) : null}
          <VerticalStack as="ul" gap="gap-1.5" role="list">
            {status.transports.map((transport) => (
              <TransportRow key={transport.transportId} transport={transport} busy={busy} onSession={(id) => void setSession(id)} onDefault={(id) => void setDefault(id)} />
            ))}
          </VerticalStack>
          {/* The place is kept when there is no override: the first "Use here" would otherwise add a line, grow the popover and draw it one frame at its old anchor. */}
          <HorizontalStack
            as="div"
            data-follow-default=""
            align="items-start"
          >
            <ButtonAction
              variant="secondary"
              size="sm"
              disabled={busy || status.sessionOverrideTransportId === null}
              onClick={() => void setSession(null)}
              label={`Follow the default (${status.defaultTransportId})`}
            />
          </HorizontalStack>
        </VerticalStack>
      </PanelPopover>
    </VerticalStack>
  );
}
