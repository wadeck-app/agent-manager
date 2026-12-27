import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@/dsl-components/detail/permissions/renderWithFeed.js';
import { stubFetch } from '@/dsl-components/owned/testFetch.js';
import { StartDaemon } from './StartDaemon.js';

afterEach(() => vi.unstubAllGlobals());

const startButton = (): HTMLElement => screen.getByRole('button', { name: 'Start the daemon' });

describe('StartDaemon (D78)', () => {
  it('runs the page action once with no argument, shows a loading state while it waits, then says it started and that the page notices', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const startDaemon = vi.fn(async () => {
      await gate;
      return { ok: true, started: true, alreadyRunning: false, pid: 4242, logFile: 'logs/daemon-2026-12-11.log' };
    });
    render(<StartDaemon />, { actions: { startDaemon } });
    await userEvent.click(startButton());
    await waitFor(() => expect(startButton()).toBeDisabled());
    expect(screen.getByRole('status')).toHaveTextContent('Starting the daemon');
    release();
    expect(await screen.findByText(/The daemon started \(pid 4242\)\. This page updates within 5 seconds\./)).toBeInTheDocument();
    expect(startDaemon).toHaveBeenCalledTimes(1);
    expect(startDaemon).toHaveBeenCalledWith();
    // Done: no second start from the same button, and no manual command.
    expect(startButton()).toBeDisabled();
    expect(document.querySelector('[data-daemon-command]')).toBeNull();
  });

  it('a daemon that already runs is said so', async () => {
    const startDaemon = vi.fn().mockResolvedValue({ ok: true, started: false, alreadyRunning: true });
    render(<StartDaemon />, { actions: { startDaemon } });
    await userEvent.click(startButton());
    expect(await screen.findByText(/already running/)).toBeInTheDocument();
  });

  it('a failure shows the reason and the fix, then the manual command with a copy button, and the button can be pressed again', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const startDaemon = vi.fn().mockRejectedValue(Object.assign(new Error('~/.config/agent-manager/cli-bundle.json does not exist. run: agent-manager cli register, then try again. Or start it by hand: agent-manager start --detach'), { status: 409 }));
    render(<StartDaemon />, { actions: { startDaemon } });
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
    const startDaemon = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    render(<StartDaemon />, { actions: { startDaemon } });
    await userEvent.click(startButton());
    expect(await screen.findByText(/The daemon could not be started\./)).toBeInTheDocument();
  });

  it('a page that did not wire the action says how to wire it, shows the manual command, and sends nothing', async () => {
    const { calls } = stubFetch({});
    render(<StartDaemon />);
    await userEvent.click(startButton());
    expect(await screen.findByText(/does not run \$actions\.startDaemon/)).toBeInTheDocument();
    expect(document.querySelector('[data-daemon-command]')).toHaveTextContent('agent-manager start --detach');
    expect(startButton()).toBeEnabled();
    expect(calls).toHaveLength(0);
  });

  it('an action that sent nothing (the same one still runs) says it was not sent and leaves the button usable', async () => {
    const startDaemon = vi.fn().mockResolvedValue(undefined);
    render(<StartDaemon />, { actions: { startDaemon } });
    await userEvent.click(startButton());
    expect(await screen.findByText(/The request was not sent: the same action is still running/)).toBeInTheDocument();
    expect(startButton()).toBeEnabled();
    expect(startButton()).not.toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('status')).toBeNull();
  });
});
