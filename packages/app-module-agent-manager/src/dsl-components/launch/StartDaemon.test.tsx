import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedCsrfToken } from '../data/http.js';
import { stubFetch } from '../owned/testFetch.js';
import { StartDaemon } from './StartDaemon.js';

beforeEach(() => seedCsrfToken('t'));
afterEach(() => vi.unstubAllGlobals());

const startButton = (): HTMLElement => screen.getByRole('button', { name: 'Start the daemon' });

describe('StartDaemon (D78)', () => {
  it('posts once with no body, shows a loading state while it waits, then says it started and that the page notices', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { calls } = stubFetch({
      'POST /daemon/start': async () => {
        await gate;
        return { body: { ok: true, started: true, alreadyRunning: false, pid: 4242, logFile: 'logs/daemon-2026-12-11.log' } };
      },
    });
    render(<StartDaemon />);
    await userEvent.click(startButton());
    await waitFor(() => expect(startButton()).toBeDisabled());
    expect(screen.getByRole('status')).toHaveTextContent('Starting the daemon');
    release();
    expect(await screen.findByText(/The daemon started \(pid 4242\)\. This page updates within 5 seconds\./)).toBeInTheDocument();
    expect(calls.filter((call) => call.path === '/daemon/start')).toHaveLength(1);
    expect(calls[0]?.body).toBeUndefined();
    // Done: no second start from the same button, and no manual command.
    expect(startButton()).toBeDisabled();
    expect(document.querySelector('[data-daemon-command]')).toBeNull();
  });

  it('a daemon that already runs is said so', async () => {
    stubFetch({ 'POST /daemon/start': { body: { ok: true, started: false, alreadyRunning: true } } });
    render(<StartDaemon />);
    await userEvent.click(startButton());
    expect(await screen.findByText(/already running/)).toBeInTheDocument();
  });

  it('a failure shows the reason and the fix, then the manual command with a copy button, and the button can be pressed again', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    stubFetch({
      'POST /daemon/start': { status: 409, body: { ok: false, error: { code: 'cli-bundle-unknown', message: '~/.config/agent-manager/cli-bundle.json does not exist', hint: 'run: agent-manager cli register, then try again. Or start it by hand: agent-manager start --detach' } } },
    });
    render(<StartDaemon />);
    expect(document.querySelector('[data-daemon-command]')).toBeNull();
    await userEvent.click(startButton());
    const error = await screen.findByText(/The daemon could not be started\./);
    expect(error).toHaveTextContent('cli-bundle.json does not exist');
    expect(error).toHaveTextContent('run: agent-manager cli register, then try again');
    expect(document.querySelector('[data-daemon-command]')).toHaveTextContent('agent-manager start --detach');
    expect(startButton()).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Copy the command' }));
    expect(writeText).toHaveBeenCalledWith('agent-manager start --detach');
  });

  it('an unreachable server is a visible failure too', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    render(<StartDaemon />);
    await userEvent.click(startButton());
    expect(await screen.findByText(/The daemon could not be started\./)).toBeInTheDocument();
  });
});
