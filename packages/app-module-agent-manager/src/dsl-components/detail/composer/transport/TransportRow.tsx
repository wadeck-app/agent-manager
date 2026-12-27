import { ButtonAction, CopyButton, HorizontalStack, Icon, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { Tooltip } from '#dsl-components/detail/deps.js';
import type { TransportStatusDto } from '#dsl-components/detail/deps.js';
import { firstCommand, shortText } from './transportText.js';

/** What a typed delivery means for the agent, said in the tooltip of the transport name only (never a line of the row). */
const TYPED_WARNING = 'The text is typed into the terminal as if you had written it: the agent sees it as your own message, not as a message from another session. A dialog open in that terminal blocks it.';
const OWNED_WARNING = 'The text is sent to the session as a prompt from you, with no wrapper: the agent sees it as your own message, not as a message from another session.';
const PEER_LINE = 'Sent as a peer message, wrapped by Claude Code.';

/** The tooltip of a transport name: how it delivers, and the whole reason and fix when it does not work. */
export function transportTip(transport: TransportStatusDto): string {
  const delivery = transport.deliveredAs === 'typed' ? (transport.transportId === 'owned' ? OWNED_WARNING : TYPED_WARNING) : PEER_LINE;
  if (transport.available || transport.probed === false) {
    return delivery;
  }
  return `${delivery} ${transport.reason}${transport.fix === '' ? '' : ` ${transport.fix}`}`;
}

export interface TransportRowProps {
  transport: TransportStatusDto;
  busy: boolean;
  onSession: (transportId: string) => void;
  onDefault: (transportId: string) => void;
}

/**
 * One transport of the popover, plain: a status icon, its name and the two actions. The row in use has the primary border. Only a transport that does not
 * work says more: a short cause and its fix (a command gets a copy button). Everything longer is in the tooltip of the name.
 */
export function TransportRow({ transport, busy, onSession, onDefault }: TransportRowProps) {
  const { transportId, available, selected, isDefault, sessionOverride } = transport;
  const probing = transport.probed === false;
  const command = firstCommand(transport.fix);
  const muted = !probing && !available;

  // Determine the status icon and tone
  let statusIcon: { name: string; label: string; tone?: 'muted' | 'success' | 'warning' | 'danger' | 'default' | 'info' } = { name: 'circle-check', label: 'Available', tone: 'success' };
  if (probing) {
    statusIcon = { name: 'loader-circle', label: 'Checking', tone: 'muted' };
  } else if (!available) {
    statusIcon = { name: 'triangle-alert', label: 'Not available', tone: 'warning' };
  }

  return (
    <VerticalStack
      as="li"
      gap="gap-0.5"
      padding="md"
      data-transport={transportId}
      data-available={probing ? 'checking' : String(available)}
    >
      <HorizontalStack gap="gap-1.5" align="items-center" itemSizes={['auto', 'auto', 'flex']}>
        <Icon name={statusIcon.name} label={statusIcon.label} tone={statusIcon.tone} size="sm" spin={probing} />

        <Tooltip content={transportTip(transport)} describe={false}>
          <Text
            text={transportId}
            size="sm"
            weight="medium"
            tone={muted ? 'muted' : 'default'}
            focusable={true}
          />
        </Tooltip>

        {available && !probing ? (
          <HorizontalStack
            role="group"
            ariaLabel={`Use ${transportId}`}
            gap="gap-1"
            justify="justify-end"
          >
            <ButtonAction
              variant="secondary"
              size="sm"
              disabled={busy || sessionOverride}
              onClick={() => onSession(transportId)}
              label="Use here"
            />
            <ButtonAction
              variant="secondary"
              size="sm"
              disabled={busy || isDefault}
              onClick={() => onDefault(transportId)}
              label="Make default"
            />
          </HorizontalStack>
        ) : null}
      </HorizontalStack>

      {probing ? <Text text="Checking..." size="xs" tone="muted" /> : null}

      {muted ? <Text text={shortText(transport.reason)} size="xs" tone="warning" /> : null}

      {muted && transport.fix !== '' ? (
        <HorizontalStack gap="gap-1" align="items-center">
          {command !== undefined ? (
            <>
              <Text text={command} mono size="xs" tone="default" truncate maxWidth="2xs" />
              <CopyButton
                iconOnly
                text={command}
                label={`Copy the command to fix ${transportId}`}
                size="sm"
              />
            </>
          ) : (
            <Text text={shortText(transport.fix)} size="xs" tone="muted" />
          )}
        </HorizontalStack>
      ) : null}
    </VerticalStack>
  );
}
