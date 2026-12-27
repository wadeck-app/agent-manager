import { Banner, ButtonAction, CodeBlock, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { runAction } from '@/dsl-components/data/http.js';
import { useFeedActions, type ActionRunner } from '@/dsl-components/detail/permissions/GuardrailsFeedContext.js';
import type { DaemonStartOk } from '@/dsl-components/shared.js';

/** The command of the manual start: shown only when the button failed (the fallback), never as the first instruction. */
export const DAEMON_START_COMMAND = 'agent-manager start --detach';

type StartState = { kind: 'idle' } | { kind: 'starting' } | { kind: 'done'; result: DaemonStartOk } | { kind: 'failed'; text: string };

function doneText(result: DaemonStartOk): string {
  if (result.alreadyRunning) {
    return 'The daemon is already running. This page updates within 5 seconds.';
  }
  return `The daemon started${result.pid === undefined ? '' : ` (pid ${result.pid})`}. This page updates within 5 seconds.`;
}

/**
 * The "Start the daemon" button (D78): asks the module backend (the page's `$actions.startDaemon`: POST /daemon/start, sent by the shell fetcher) to start the daemon hidden, with no terminal. One click, one start: the
 * button shows its loading state until the daemon answers (up to about 10 s). A failure says why and what to do (the backend's reason and fix: the log file,
 * `agent-manager cli register`), and only then shows the manual command with a copy button. A success says that the page notices within its 5 s poll.
 * `run`: the runner to use instead of the feed's (the Guardrails page has no feed: it passes its own `$actions.startDaemon`).
 */
export function StartDaemon({ size = 'md', run }: { size?: 'sm' | 'md'; run?: ActionRunner<void> }) {
  const [state, setState] = useState<StartState>({ kind: 'idle' });
  const feedActions = useFeedActions();
  const startDaemon = run ?? feedActions.startDaemon;
  async function start(): Promise<void> {
    setState({ kind: 'starting' });
    const result = await runAction<DaemonStartOk>(() => startDaemon());
    setState(result.ok ? { kind: 'done', result: result.value } : { kind: 'failed', text: result.text });
  }
  return (
    <VerticalStack data-start-daemon="" gap="gap-2">
      <HorizontalStack wrap gap="gap-2" align="items-center">
        <ButtonAction variant="primary" size={size} icon="power" label="Start the daemon" loading={state.kind === 'starting'} disabled={state.kind === 'done'} onClick={() => void start()} />
        {state.kind === 'starting' ? <Text live size="xs" tone="muted" text="Starting the daemon, this can take a few seconds..." /> : null}
        {state.kind === 'done' ? <Text live size="xs" tone="muted" text={doneText(state.result)} data={{ 'start-daemon-done': true }} /> : null}
      </HorizontalStack>
      {state.kind === 'failed' ? (
        <Banner variant="danger">
          <VerticalStack gap="gap-2">
            <Text text={`The daemon could not be started. ${state.text}`} data={{ 'start-daemon-error': true }} />
            <VerticalStack data-daemon-command="" gap="gap-0">
              <CodeBlock text={DAEMON_START_COMMAND} wrap copyLabel="Copy the command" />
            </VerticalStack>
          </VerticalStack>
        </Banner>
      ) : null}
    </VerticalStack>
  );
}
