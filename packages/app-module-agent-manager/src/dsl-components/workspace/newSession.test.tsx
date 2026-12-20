import { hoverTip, liveTooltip } from '../detail/status/liveTooltip.js';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownedDto, row } from '@/commons/situations/sessions.js';
import { currentActions, stubFetch } from '../owned/testActions.js';
import type { PageActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { Workspace } from './Workspace.js';

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

const ID = '33333333-3333-4333-8333-333333333333';

function Page({ ownedError = null, address = {}, pageActions }: { ownedError?: { code: string; message: string; hint: string } | null; address?: Record<string, string>; pageActions?: PageActions }) {
  const [params, setParams] = useState<Record<string, string>>(address);
  const service: UrlParamService = {
    get: (key) => params[key] ?? null,
    set: (key, value, opts) =>
      setParams((current) => {
        // A null value removes the key (UrlParamService contract).
        const next: Record<string, string> = { ...current };
        if (value === null) {
          delete next[key];
        } else {
          next[key] = value;
        }
        (opts?.remove ?? []).forEach((removed) => delete next[removed]);
        return next;
      }),
  };
  return (
    <UrlParamContext.Provider value={service}>
      {/* violations-suppress: shared/no-out-of-repo-path a Windows path as the user types it, never read from disk */}
      <Workspace sessions={[row({ folder: 'shop', cwd: 'C:\\Projects\\shop' })]} userStateError="" hiddenDead={0} ownedError={ownedError} ownedErrorText={ownedError === null ? '' : `${ownedError.message}. ${ownedError.hint}`} {...(pageActions === undefined ? {} : { pageActions })} />
      <div data-testid="session-param">{params['session'] ?? ''}</div>
      <div data-testid="address">{JSON.stringify(params)}</div>
    </UrlParamContext.Provider>
  );
}

describe('the New session entry of the toolbar', () => {
  it('opens the dialog, launches, lists the new session at once as starting, and selects it', async () => {
    stubFetch({
      // violations-suppress: shared/no-out-of-repo-path a path as a plain value (an example or a test input), never read from disk
      'POST /owned/launch': { body: { ok: true, session: ownedDto({ id: ID, cwd: 'C:\\Projects\\shop', name: 'Fresh' }) } },
      // The server lists the folder of the one session among the recent ones.
      // violations-suppress: shared/no-out-of-repo-path a path as a plain value (an example or a test input), never read from disk
      'GET /folders/recent': { body: { ok: true, warnings: [], folders: [{ name: 'shop', path: 'C:\\Projects\\shop', hasGit: false, isRecent: true, isKnownProject: true, isLink: false, lastUsedAt: 1, uses: 1, exists: true }] } },
    });
    render(<Page pageActions={currentActions()} />);
    await userEvent.click(screen.getByRole('button', { name: 'New session' }));
    expect(screen.getByRole('dialog', { name: 'New session' })).toBeInTheDocument();
    // The folder of the one listed session is offered.
    await userEvent.click(await screen.findByRole('button', { name: /^shop/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Launch' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New session' })).toBeNull());
    expect(screen.getByTestId('session-param')).toHaveTextContent(ID);
    await waitFor(() => {
      const rowElement = document.querySelector(`[data-session-id="${ID}"]`);
      expect(rowElement).toBeInTheDocument();
    });
    const rowElement = document.querySelector(`[data-session-id="${ID}"]`) as HTMLElement;
    // The Herdr row keeps the detail line in the tooltip of the name and the host in the tooltip of the program icon.
    const tipTrigger = rowElement.querySelector<HTMLElement>('[data-tip-fill], [data-tip-fit]');
    if (tipTrigger?.parentElement) {
      hoverTip(tipTrigger);
      expect(liveTooltip()).toHaveTextContent('Starting... no transcript yet');
    }
    expect(rowElement).toHaveTextContent('Web session');
    expect(rowElement).toHaveAttribute('aria-selected', 'true');
  });

  it('with the daemon not running the dialog shows the Start the daemon button and Launch stays disabled', async () => {
    stubFetch({});
    render(<Page ownedError={{ code: 'daemon-not-running', message: 'The agent-manager daemon is not running', hint: 'Run agent-manager start --detach' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'New session' }));
    expect(screen.getByRole('button', { name: 'Start the daemon' })).toBeInTheDocument();
    expect(document.querySelector('[data-daemon-command]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Launch' })).toBeDisabled();
  });

  it('the Start the daemon button runs the startDaemon action the page passed to the workspace (no request of its own), and says so when the page passed none', async () => {
    const { calls } = stubFetch({});
    const startDaemon = vi.fn(async () => ({ ok: true, started: true, alreadyRunning: false, pid: 4242 }));
    const down = { code: 'daemon-not-running', message: 'The agent-manager daemon is not running', hint: 'Run agent-manager start --detach' };
    const { unmount } = render(<Page ownedError={down} pageActions={{ startDaemon }} />);
    await userEvent.click(screen.getByRole('button', { name: 'New session' }));
    await userEvent.click(screen.getByRole('button', { name: 'Start the daemon' }));
    expect(await screen.findByText(/The daemon started \(pid 4242\)/)).toBeInTheDocument();
    expect(startDaemon).toHaveBeenCalledTimes(1);
    expect(calls.some((call) => call.path === '/daemon/start')).toBe(false);
    unmount();
    render(<Page ownedError={down} />);
    await userEvent.click(screen.getByRole('button', { name: 'New session' }));
    await userEvent.click(screen.getByRole('button', { name: 'Start the daemon' }));
    expect(await screen.findByText(/does not run \$actions\.startDaemon/)).toBeInTheDocument();
    expect(calls.some((call) => call.path === '/daemon/start')).toBe(false);
  });
});

describe('the New session dialog lives in the address (F5)', () => {
  const addressOf = (): Record<string, string> => JSON.parse(screen.getByTestId('address').textContent ?? '{}');

  it('the button writes new=1, the dialog writes its values, Cancel removes them all and keeps the other parameters', async () => {
    stubFetch({});
    render(<Page address={{ mode: 'tree' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'New session' }));
    expect(screen.getByRole('dialog', { name: 'New session' })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'opus');
    expect(addressOf()).toEqual({ mode: 'tree', new: '1', host: 'web', model: 'opus', perm: '' });
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New session' })).toBeNull());
    expect(addressOf()).toEqual({ mode: 'tree', new: '' });
  });

  it('a reload (the same address, a new page) reopens the dialog with the same values', async () => {
    stubFetch({});
    render(<Page address={{ new: '1', host: 'terminal', model: 'haiku', perm: 'plan', folder: '/work/shop', name: 'fix' }} />);
    expect(screen.getByRole('dialog', { name: 'New session' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Terminal session/ })).toBeChecked();
    expect(screen.getByLabelText('Model')).toHaveValue('haiku');
    expect(screen.getByLabelText('Permission mode')).toHaveValue('plan');
    expect(screen.getByLabelText('Folder')).toHaveValue('/work/shop');
    expect(screen.getByLabelText('Name (optional)')).toHaveValue('fix');
  });

  it('launching closes the dialog and removes its parameters from the address', async () => {
    stubFetch({ 'POST /owned/launch': { body: { ok: true, session: ownedDto({ id: ID, cwd: '/work/shop' }) } } });
    render(<Page address={{ new: '1', folder: '/work/shop' }} pageActions={currentActions()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Launch' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New session' })).toBeNull());
    expect(addressOf()).toMatchObject({ new: '', session: ID });
    expect(Object.keys(addressOf()).sort()).toEqual(['new', 'session']);
  });
});
