import { IconButton } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '#dsl-components/data/types.js';
import { canAdopt } from '#dsl-components/logic/forms/adoptExternal.js';
import { DAEMON_DOWN_REASON, useDaemonDown } from '../DaemonState.js';
import { useAdopt } from './AdoptProvider.js';

const ADOPT_TIP = 'Adopt into Web: resume this session here (same session id) so you can answer it in this page. Opens a dialog that says what happens to its terminal.';

/**
 * The header button of a discovered (external) session: opens the adoption dialog. Nothing is sent by the click itself; the dialog looks at the session first and
 * only its confirm button ends a herdr-core terminal. Renders nothing for an owned or an ended session.
 */
export function AdoptAction({ session }: { session: AgentRow }) {
  const adopt = useAdopt();
  const daemonDown = useDaemonDown();
  if (adopt === undefined || !canAdopt(session)) {
    return null;
  }
  return (
    <IconButton
      variant="ghost"
      aria-label="Adopt into Web"
      tooltip={daemonDown ? DAEMON_DOWN_REASON : ADOPT_TIP}
      disabled={daemonDown}
      onClick={() => adopt.open({ sessionId: session.sessionId, name: session.displayName, hint: session.adoptReadiness })}
      icon="external-link"
    />
  );
}
