import { Banner, ButtonAction, CopyButton } from '@wadeck-app/dsl-ui';
import { Power } from 'lucide-react';
import { useState } from 'react';
import { requestJson } from '../data/http.js';
import type { DaemonStartOk } from '../shared.js';

/** The command of the manual start: shown only when the button failed (the fallback), never as the first instruction. */
export const DAEMON_START_COMMAND = 'agent-manager start --detach';

const COMMAND_CLASS = 'bg-surface-deeper rounded border border-border px-2 py-1 font-mono text-am-mono text-content';
const ROW_CLASS = 'flex flex-wrap items-center gap-2';

type StartState = { kind: 'idle' } | { kind: 'starting' } | { kind: 'done'; result: DaemonStartOk } | { kind: 'failed'; text: string };

function doneText(result: DaemonStartOk): string {
  if (result.alreadyRunning) {
    return 'The daemon is already running. This page updates within 5 seconds.';
  }
  return `The daemon started${result.pid === undefined ? '' : ` (pid ${result.pid})`}. This page updates within 5 seconds.`;
}

/**
 * The "Start the daemon" button (D78): asks the module backend (POST /daemon/start) to start the daemon hidden, with no terminal. One click, one start: the
 * button shows its loading state until the daemon answers (up to about 10 s). A failure says why and what to do (the backend's reason and fix: the log file,
 * `agent-manager cli register`), and only then shows the manual command with a copy button. A success says that the page notices within its 5 s poll.
 */
export function StartDaemon({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const [state, setState] = useState<StartState>({ kind: 'idle' });
  async function start(): Promise<void> {
    setState({ kind: 'starting' });
    const result = await requestJson<DaemonStartOk>('/daemon/start', { method: 'POST' });
    setState(result.ok ? { kind: 'done', result: result.value } : { kind: 'failed', text: result.text });
  }
  return (
    <div data-start-daemon="" className="flex flex-col gap-2">
      <div className={ROW_CLASS}>
        <ButtonAction variant="primary" size={size} icon={<Power aria-hidden="true" className="h-4 w-4" />} label="Start the daemon" loading={state.kind === 'starting'} disabled={state.kind === 'done'} onClick={() => void start()} />
        {state.kind === 'starting' ? <span role="status" className="text-xs text-muted">Starting the daemon, this can take a few seconds...</span> : null}
        {state.kind === 'done' ? <span role="status" data-start-daemon-done="" className="text-xs text-muted">{doneText(state.result)}</span> : null}
      </div>
      {state.kind === 'failed' ? (
        <Banner variant="danger">
          <p data-start-daemon-error="">{`The daemon could not be started. ${state.text}`}</p>
          <div className={`mt-2 ${ROW_CLASS}`}>
            <code data-daemon-command="" className={COMMAND_CLASS}>
              {DAEMON_START_COMMAND}
            </code>
            <CopyButton iconOnly text={DAEMON_START_COMMAND} label="Copy the command" />
          </div>
        </Banner>
      ) : null}
    </div>
  );
}
