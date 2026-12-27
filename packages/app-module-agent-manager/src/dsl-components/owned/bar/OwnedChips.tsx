import { Badge, Text } from '@wadeck-app/dsl-ui';
import { HOST_LABEL, HOST_MEANING } from '#dsl-components/logic/owned.js';
import type { OwnedHostKind, SessionRowDto } from '#dsl-components/shared.js';
import { ToolBadge } from './ToolBadge.js';

// Icon name and hue per host kind
const HOST_ICON: Record<OwnedHostKind, string> = { 'stream-json': 'globe', hc: 'square-terminal', bg: 'server-cog' };
const HOST_HUE: Record<OwnedHostKind, number> = { 'stream-json': 180, hc: 120, bg: 300 };

/**
 * The host of an owned session: 'Web', 'Terminal' or 'Background', with its icon, then the tool when it is not Claude Code (OpenCode, Codex: ToolBadge).
 * Nothing for a discovered session (its rows stay as quiet as before).
 * `textOnly` (the one-line detail header): the word alone, no icon, in a badge of the colour of its host; how the session runs is in its tooltip.
 */
export function HostBadge({ session, iconOnly = false, textOnly = false }: { session: Pick<SessionRowDto, 'launchedBy' | 'host' | 'tool'>; iconOnly?: boolean; textOnly?: boolean }) {
  if (session.launchedBy !== 'agent-manager' || session.host === null) {
    return null;
  }
  const tool = <ToolBadge session={session} iconOnly={iconOnly} />;
  const icon = HOST_ICON[session.host];
  const hue = HOST_HUE[session.host];
  const label = HOST_LABEL[session.host];
  const meaning = HOST_MEANING[session.host];

  if (textOnly) {
    return (
      <>
        <Badge label={label} hue={hue} title={meaning} data={{ 'host-badge': session.host }} />
        {tool}
      </>
    );
  }

  if (iconOnly) {
    return (
      <>
        <Badge label="" icon={icon} hue={hue} ariaLabel={`${label}: ${meaning}`} data={{ 'host-badge': session.host }} />
        {tool}
      </>
    );
  }

  return (
    <>
      <Badge label={label} icon={icon} hue={hue} title={meaning} data={{ 'host-badge': session.host }} />
      {tool}
    </>
  );
}
