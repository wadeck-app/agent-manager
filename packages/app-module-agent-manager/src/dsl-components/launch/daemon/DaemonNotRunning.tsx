import { Banner, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { ActionRunner } from '@/dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { StartDaemon } from './StartDaemon.js';

export { DAEMON_START_COMMAND } from './StartDaemon.js';

/**
 * The daemon is not running: the sentence and the "Start the daemon" button (D78). The manual command appears only when the start failed.
 * `compact`: one line (the sentence and a small button side by side, no block), for a dialog that is already short.
 */
export function DaemonNotRunning({ what = 'launch a session', enables = 'Launch', compact = false, run }: { what?: string; enables?: string; compact?: boolean; run?: ActionRunner<void> }) {
  if (compact) {
    return (
      <HorizontalStack wrap gap="gap-2" align="items-center" data-daemon-not-running="compact">
        <Text size="sm" tone="muted" text={`The daemon is not running, so you cannot ${what}.`} />
        <StartDaemon size="sm" {...(run === undefined ? {} : { run })} />
      </HorizontalStack>
    );
  }
  return (
    <Banner variant="warning">
      <VerticalStack gap="gap-2">
        <Text weight="medium" text={`The agent-manager daemon is not running, so you cannot ${what} from here.`} />
        <Text text={`Start it, then this page notices within 5 seconds and enables ${enables}.`} />
        <StartDaemon {...(run === undefined ? {} : { run })} />
      </VerticalStack>
    </Banner>
  );
}
