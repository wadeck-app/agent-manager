import { ButtonAction, CopyButton } from '@wadeck-app/dsl-ui';
import { CircleCheck, LoaderCircle, TriangleAlert } from 'lucide-react';
import { Tooltip } from '../deps.js';
import type { TransportStatusDto } from '../deps.js';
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

const ICON = 'h-am-icon-sm w-am-icon-sm shrink-0';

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
  return (
    <li data-transport={transportId} data-available={probing ? 'checking' : String(available)} className={`flex flex-col gap-0.5 rounded border px-2 py-1.5 ${selected ? 'border-primary bg-primary-light' : 'border-border'} ${muted ? 'bg-muted-bg/40' : ''}`}>
      <div className="flex items-center gap-1.5">
        {probing ? (
          <LoaderCircle aria-label="Checking" className={`${ICON} animate-spin text-muted motion-reduce:animate-none`} />
        ) : available ? (
          <CircleCheck aria-label="Available" className={`${ICON} text-hue-green`} />
        ) : (
          <TriangleAlert aria-label="Not available" className={`${ICON} text-warning-text`} />
        )}
        <Tooltip content={transportTip(transport)} describe={false}>
          <span tabIndex={0} className={`text-sm font-medium ${muted ? 'text-muted' : 'text-content'}`}>
            {transportId}
          </span>
        </Tooltip>
        {available && !probing ? (
          <span role="group" aria-label={`Use ${transportId}`} className="ml-auto flex gap-1">
            <ButtonAction variant="secondary" size="sm" disabled={busy || sessionOverride} onClick={() => onSession(transportId)} label="Use here" />
            <ButtonAction variant="secondary" size="sm" disabled={busy || isDefault} onClick={() => onDefault(transportId)} label="Make default" />
          </span>
        ) : null}
      </div>
      {probing ? <p className="pl-5 text-xs text-muted">Checking...</p> : null}
      {muted ? <p className="pl-5 text-xs text-warning-text">{shortText(transport.reason)}</p> : null}
      {muted && transport.fix !== '' ? (
        <p className="flex items-center gap-1 pl-5 text-xs text-muted">
          {command !== undefined ? (
            <>
              <code className="bg-surface-deeper truncate rounded px-1 font-mono text-am-mono text-content">{command}</code>
              <CopyButton iconOnly text={command} label={`Copy the command to fix ${transportId}`} />
            </>
          ) : (
            <span>{shortText(transport.fix)}</span>
          )}
        </p>
      ) : null}
    </li>
  );
}
