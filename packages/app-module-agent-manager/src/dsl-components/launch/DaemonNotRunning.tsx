import { Banner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { StartDaemon } from './StartDaemon.js';

export { DAEMON_START_COMMAND } from './StartDaemon.js';

/** The daemon is not running: the sentence and the "Start the daemon" button (D78). The manual command appears only when the start failed. */
export function DaemonNotRunning({ what = 'launch a session', enables = 'Launch' }: { what?: string; enables?: string }) {
  return (
    <Banner variant="warning">
      <VerticalStack gap="gap-2">
        <Text weight="medium" text={`The agent-manager daemon is not running, so you cannot ${what} from here.`} />
        <Text text={`Start it, then this page notices within 5 seconds and enables ${enables}.`} />
        <StartDaemon />
      </VerticalStack>
    </Banner>
  );
}
