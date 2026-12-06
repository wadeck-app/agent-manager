import { Tooltip } from '@wadeck-app/dsl-ui';
import { Globe, ServerCog, SquareTerminal, type LucideIcon } from 'lucide-react';
import { HOST_LABEL, HOST_MEANING } from '../logic/owned.js';
import type { OwnedHostKind, SessionRowDto } from '../shared.js';
import { Chip, type ChipVariant } from '../ui/Chip.js';
import { ToolBadge } from './ToolBadge.js';

const HOST_ICON: Record<OwnedHostKind, LucideIcon> = { 'stream-json': Globe, hc: SquareTerminal, bg: ServerCog };

// One colour per host; the word stays in the chip, the colour is never the only carrier.
const HOST_VARIANT: Record<OwnedHostKind, ChipVariant> = { 'stream-json': 'info', hc: 'success', bg: 'purple' };

/**
 * The host of an owned session: 'Web', 'Terminal' or 'Background', with its icon, then the tool when it is not Claude Code (OpenCode, Codex: ToolBadge).
 * Nothing for a discovered session (its rows stay as quiet as before).
 * `textOnly` (the one-line detail header): the word alone, no icon, in a chip of the colour of its host; how the session runs is in its tooltip.
 */
export function HostBadge({ session, iconOnly = false, textOnly = false }: { session: Pick<SessionRowDto, 'launchedBy' | 'host' | 'tool'>; iconOnly?: boolean; textOnly?: boolean }) {
  if (session.launchedBy !== 'agent-manager' || session.host === null) {
    return null;
  }
  const tool = <ToolBadge session={session} iconOnly={iconOnly} />;
  if (textOnly) {
    return (
      <>
        <Tooltip content={HOST_MEANING[session.host]}>
          <Chip data-host-badge={session.host} variant={HOST_VARIANT[session.host]}>
            {HOST_LABEL[session.host]}
          </Chip>
        </Tooltip>
        {tool}
      </>
    );
  }
  const Icon = HOST_ICON[session.host];
  return (
    <>
      <Tooltip content={iconOnly ? `${HOST_LABEL[session.host]}: ${HOST_MEANING[session.host]}` : HOST_MEANING[session.host]}>
        <Chip data-host-badge={session.host} variant={HOST_VARIANT[session.host]} icon={<Icon className="h-am-icon-sm w-am-icon-sm" />}>
          {iconOnly ? <span className="sr-only">{HOST_LABEL[session.host]}</span> : HOST_LABEL[session.host]}
        </Chip>
      </Tooltip>
      {tool}
    </>
  );
}
