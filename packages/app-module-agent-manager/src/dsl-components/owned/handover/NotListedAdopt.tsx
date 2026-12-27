import { ButtonAction, Tooltip } from '@wadeck-app/dsl-ui';
import { DAEMON_DOWN_REASON, useDaemonDown } from '../DaemonState.js';
import { useAdopt } from './AdoptProvider.js';

const TIP = 'Resume this conversation here as a Web session (same session id). The dialog first says what the daemon found.';

/**
 * Under "The session is not in the list": a session whose process ended (the user exited it, or it crashed) is still a conversation on disk. Adopt asks the daemon
 * (read-only first): it resumes it as a Web session when it finds the transcript, and says why when it cannot (no transcript, a folder that is gone).
 */
export function NotListedAdopt({ sessionId }: { sessionId: string }) {
  const adopt = useAdopt();
  const daemonDown = useDaemonDown();
  if (adopt === undefined) {
    return null;
  }
  const open = () => adopt.open({ sessionId, name: sessionId });
  // A button that is off carries its own reason as a tooltip; an enabled one gets the explanation of what Adopt does.
  return daemonDown ? (
    <ButtonAction variant="primary" label="Adopt into Web" disabled disabledReason={DAEMON_DOWN_REASON} onClick={open} />
  ) : (
    <Tooltip content={TIP}>
      <ButtonAction variant="primary" label="Adopt into Web" onClick={open} />
    </Tooltip>
  );
}
