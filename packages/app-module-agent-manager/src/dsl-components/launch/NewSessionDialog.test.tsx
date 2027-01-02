import { hoverTip, liveTooltip } from '../detail/status/liveTooltip.js';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LAUNCH_STORAGE_KEY } from '../logic/forms/launchForm.js';
import { ownedDto } from '#commons/situations/sessions.js';
import { renderWithActions as renderWithFeed, stubFetch } from '../owned/testActions.js';
import type { ApiError } from '../shared.js';
import { UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { DAEMON_START_COMMAND } from './daemon/DaemonNotRunning.js';
import { NewSessionDialog } from './NewSessionDialog.js';
import { render as renderBare } from '../detail/permissions/renderWithFeed.js';

// The page reads the model versions at mount (page source `models`): the stand-in does the same through the stubbed fetch.
const render = (ui: ReactElement) => renderWithFeed(ui, { load: ['models'] });

// The folder picker reads the folder routes as soon as the dialog opens: an empty machine unless a test routes its own.
beforeEach(() => {
  window.localStorage.clear();
  stubFetch({});
});
afterEach(() => vi.unstubAllGlobals());

const NOT_RUNNING: ApiError = { code: 'daemon-not-running', message: 'The agent-manager daemon is not running', hint: 'Start it with: agent-manager start --detach' };

/** An address kept in a map, with the semantics of the host service (set writes the key, `remove` deletes others in the same update). */
function addressOf(initial: Record<string, string> = {}): UrlParamService & { map: Map<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    map,
    get: (key) => map.get(key) ?? null,
    set: (key, value, opts) => {
      // A null value removes the key (UrlParamService contract).
      if (value === null) {
        map.delete(key);
      } else {
        map.set(key, value);
      }
      (opts?.remove ?? []).forEach((removed) => map.delete(removed));
    },
  };
}

function open(props: Partial<Parameters<typeof NewSessionDialog>[0]> = {}, address: Record<string, string> = {}) {
  const onClose = vi.fn();
  const onLaunched = vi.fn();
  const url = addressOf(address);
  const view = render(
    <UrlParamContext.Provider value={url}>
      <NewSessionDialog ownedError={null} ownedErrorText="" onClose={onClose} onLaunched={onLaunched} {...props} />
    </UrlParamContext.Provider>,
  );
  return { onClose, onLaunched, url, ...view };
}

const launchButton = (): HTMLElement => screen.getByRole('button', { name: 'Launch' });
const folder = (): HTMLInputElement => screen.getByLabelText('Folder');

describe('New session dialog: the form', () => {
  it('keeps Launch disabled until the folder is a valid absolute path, and says why a path is refused', async () => {
    open();
    expect(launchButton()).toBeDisabled();
    await userEvent.type(folder(), 'shop');
    expect(screen.getByRole('alert')).toHaveTextContent(/absolute path/);
    expect(launchButton()).toBeDisabled();
    await userEvent.clear(folder());
    // violations-suppress: shared/no-out-of-repo-path a Windows path as the user types it, never read from disk
    await userEvent.type(folder(), 'C:\\Projects\\shop');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(launchButton()).toBeEnabled();
  });

  it('holds a Terminal session name to the hc terminal shape', async () => {
    open();
    await userEvent.type(folder(), '/work/shop');
    await userEvent.type(screen.getByLabelText('Name (optional)'), 'Billing fix');
    expect(launchButton()).toBeEnabled();
    await userEvent.click(screen.getByRole('radio', { name: /Terminal session/ }));
    expect(screen.getByRole('alert')).toHaveTextContent(/1 to 32 characters/);
    expect(launchButton()).toBeDisabled();
  });

  it('offers the recent folders of the server (the default picker), one click fills the folder and shows its branch', async () => {
    stubFetch({
      'GET /folders/recent': {
        body: {
          ok: true,
          warnings: [],
          folders: [
            { name: 'new', path: '/work/new', hasGit: true, isRecent: true, isKnownProject: true, isLink: false, branch: 'main', lastUsedAt: 99, uses: 2, exists: true },
            { name: 'old', path: '/work/old', hasGit: false, isRecent: true, isKnownProject: true, isLink: false, lastUsedAt: 1, uses: 1, exists: true },
          ],
        },
      },
    });
    open();
    const buttons = await screen.findAllByRole('button', { name: /^(new|old)/ });
    expect(
      buttons.map((button) => {
        hoverTip(button);
        return liveTooltip().textContent;
      }),
    ).toEqual(['/work/new', '/work/old']);
    await userEvent.click(buttons[0]!);
    expect(folder().value).toBe('/work/new');
    // The full path in the field is enough: no second chip with a folder icon, a name and a branch.
    expect(document.querySelector('[data-picked-folder]')).toBeNull();
  });

  it('describes both hosts honestly and remembers the host, model and mode (not the folder)', async () => {
    const first = open();
    // The description of a host is its tooltip (see NewSessionDialog.form.test.tsx), never text under the title.
    await userEvent.click(screen.getByRole('radio', { name: /Terminal session/ }));
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'haiku');
    await userEvent.selectOptions(screen.getByLabelText('Permission mode'), 'plan');
    await userEvent.type(folder(), '/work/shop');
    expect(JSON.parse(window.localStorage.getItem(LAUNCH_STORAGE_KEY) ?? '{}')).toEqual({ hostKind: 'hc', model: 'haiku', permissionMode: 'plan' });
    first.unmount();
    open();
    expect(screen.getByRole('radio', { name: /Terminal session/ })).toBeChecked();
    expect(screen.getByLabelText('Model')).toHaveValue('haiku');
    expect(screen.getByLabelText('Permission mode')).toHaveValue('plan');
    expect(folder().value).toBe('');
  });
});

describe('New session dialog: the daemon', () => {
  it('daemon not running: shows the Start the daemon button (no terminal instruction) and keeps Launch disabled', async () => {
    open({ ownedError: NOT_RUNNING, ownedErrorText: `${NOT_RUNNING.message}. ${NOT_RUNNING.hint}` });
    expect(screen.getByRole('button', { name: 'Start the daemon' })).toBeInTheDocument();
    expect(screen.queryByText(/Start it in a terminal/i)).toBeNull();
    expect(document.querySelector('[data-daemon-command]')).toBeNull();
    expect(DAEMON_START_COMMAND).toBe('agent-manager start --detach');
    await userEvent.type(folder(), '/work/shop');
    expect(launchButton()).toBeDisabled();
  });

  // Rule 6 of the UX quality pass: a greyed-out control says the real reason, never a generic one (AGENT-88).
  it('the disabled Launch names the stopped daemon, even with a valid folder, and says nothing once the daemon runs', async () => {
    const view = open({ ownedError: NOT_RUNNING, ownedErrorText: `${NOT_RUNNING.message}. ${NOT_RUNNING.hint}` });
    expect(launchButton()).toHaveAccessibleDescription(/daemon is not running.*Start the daemon/i);
    // violations-suppress: shared/no-out-of-repo-path a Windows path as the user types it, never read from disk
    await userEvent.type(folder(), 'C:\\Projects\\shop');
    expect(launchButton()).toHaveAccessibleDescription(/daemon is not running/i);
    view.unmount();
    open();
    // violations-suppress: shared/no-out-of-repo-path a Windows path as the user types it, never read from disk
    await userEvent.type(folder(), 'C:\\Projects\\shop');
    expect(launchButton()).toBeEnabled();
    expect(launchButton()).not.toHaveAccessibleDescription(/daemon|folder/i);
  });

  it('the disabled Launch names the missing or invalid folder', async () => {
    open();
    expect(launchButton()).toHaveAccessibleDescription(/enter the folder/i);
    await userEvent.type(folder(), 'shop');
    expect(launchButton()).toHaveAccessibleDescription(/absolute path/i);
  });

  it('any other daemon problem is shown as the server wrote it, with its hint, and the launch is left to answer', async () => {
    open({ ownedError: { code: 'daemon-unauthorized', message: 'The daemon refused the token', hint: 'Restart it: agent-manager stop, then agent-manager start --detach' }, ownedErrorText: 'The daemon refused the token. Restart it: agent-manager stop, then agent-manager start --detach' });
    expect(screen.getByRole('alert')).toHaveTextContent('The daemon refused the token. Restart it: agent-manager stop, then agent-manager start --detach');
    expect(document.querySelector('[data-daemon-command]')).toBeNull();
    await userEvent.type(folder(), '/work/shop');
    expect(launchButton()).toBeEnabled();
  });
});

describe('New session dialog: launching', () => {
  // User feedback 2026-12-06: every button gives feedback. Launch is busy (aria-busy) while the daemon launches.
  it('Launch is busy while the request runs', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const dto = ownedDto({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', cwd: '/work/shop' });
    stubFetch({
      'POST /owned/launch': async () => {
        await gate;
        return { body: { ok: true, session: dto } };
      },
    });
    const { onLaunched } = open();
    await userEvent.type(folder(), '/work/shop');
    await userEvent.click(launchButton());
    await waitFor(() => expect(screen.getByRole('button', { name: /Launch/ })).toHaveAttribute('aria-busy', 'true'));
    release();
    await waitFor(() => expect(onLaunched).toHaveBeenCalledWith(dto));
  });

  it('runs the page action launchOwned with only the chosen fields (the shell fetcher adds the CSRF token and the PIN), then hands the session over and closes', async () => {
    const dto = ownedDto({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', cwd: '/work/shop' });
    const { calls } = stubFetch({ 'POST /owned/launch': { body: { ok: true, session: dto } } });
    const { onLaunched, onClose } = open();
    await userEvent.type(folder(), '/work/shop');
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'haiku');
    await userEvent.click(launchButton());
    await waitFor(() => expect(onLaunched).toHaveBeenCalledWith(dto));
    expect(onClose).toHaveBeenCalled();
    // The picker's own reads (GET /folders/...) are not launches: exactly one write.
    const writes = calls.filter((call) => call.method === 'POST');
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({ path: '/owned/launch', body: { hostKind: 'stream-json', cwd: '/work/shop', model: 'haiku' } });
    expect(Object.keys(writes[0]?.body as object).sort()).toEqual(['cwd', 'hostKind', 'model']);
    // No CSRF header from the component: the module token is the shell's job now.
    expect(writes[0]?.headers).toEqual({});
  });

  it('a refused launch stays in the dialog with what the daemon said and its hint, and Launch is available again', async () => {
    stubFetch({ 'POST /owned/launch': { status: 400, body: { ok: false, error: { code: 'cwd-missing', message: 'the working directory C:\\nope cannot be used', hint: 'create the folder or pass the path of an existing project folder' } } } });
    const { onLaunched, onClose } = open();
    // violations-suppress: shared/no-out-of-repo-path a Windows path as the user types it, never read from disk
    await userEvent.type(folder(), 'C:\\nope');
    await userEvent.click(launchButton());
    expect(await screen.findByText(/cannot be used\. create the folder or pass the path/)).toBeInTheDocument();
    expect(onLaunched).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(launchButton()).toBeEnabled();
  });

  it('Escape closes the dialog', () => {
    const { onClose } = open();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('New session dialog: the Background session choice', () => {
  it('offers it as the third way to run, says the folder must be trusted, and launches with hostKind bg', async () => {
    const { calls } = stubFetch({ 'POST /owned/launch': { body: { ok: true, session: ownedDto({ hostKind: 'bg', jobId: 'abcd1234' }) } } });
    const { onLaunched } = open();
    expect(screen.queryByText(/must already be trusted by Claude Code/)).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: /Background session/ }));
    expect(screen.getByText(/must already be trusted by Claude Code/)).toBeInTheDocument();
    await userEvent.type(folder(), '/work/shop');
    await userEvent.type(screen.getByLabelText('Name (optional)'), '-bad');
    expect(screen.getByRole('alert')).toHaveTextContent(/must not start with/);
    expect(launchButton()).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('Name (optional)'));
    await userEvent.click(launchButton());
    await waitFor(() => expect(onLaunched).toHaveBeenCalled());
    expect(calls.find((call) => call.path === '/owned/launch')?.body).toMatchObject({ hostKind: 'bg', cwd: '/work/shop' });
    expect(JSON.parse(window.localStorage.getItem(LAUNCH_STORAGE_KEY) ?? '{}')).toMatchObject({ hostKind: 'bg' });
  });

  it('shows the refusal of an untrusted folder with its fix', async () => {
    stubFetch({ 'POST /owned/launch': { status: 422, body: { ok: false, error: { code: 'workspace-not-trusted', message: 'Claude Code does not trust the folder /work/shop', hint: 'run claude once in /work/shop, accept the trust dialog, quit, then retry' } } } });
    open();
    await userEvent.click(screen.getByRole('radio', { name: /Background session/ }));
    await userEvent.type(folder(), '/work/shop');
    await userEvent.click(launchButton());
    expect(await screen.findByText(/does not trust the folder .*accept the trust dialog/)).toBeInTheDocument();
  });
});

describe('New session dialog: the Tool (#189)', () => {
  it('is offered with the Terminal host only', async () => {
    open();
    expect(screen.queryByLabelText('Tool')).toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: /Terminal session/ }));
    expect(screen.getByLabelText('Tool')).toHaveValue('claude');
    await userEvent.click(screen.getByRole('radio', { name: /Web session/ }));
    expect(screen.queryByLabelText('Tool')).toBeNull();
  });

  it('OpenCode: the Claude model aliases, the permission modes and YOLO are gone, the guardrails note says what is not covered, the model is free text', async () => {
    open();
    await userEvent.click(screen.getByRole('radio', { name: /Terminal session/ }));
    await userEvent.selectOptions(screen.getByLabelText('Tool'), 'opencode');
    expect(screen.queryByLabelText('Permission mode')).toBeNull();
    expect(screen.queryByLabelText('Sandbox')).toBeNull();
    expect(screen.queryByText(/YOLO/)).toBeNull();
    expect(screen.getByLabelText('Model (optional)')).toHaveValue('');
    expect(screen.getByText(/not covered by the Claude guardrails plugin/i)).toBeInTheDocument();
    expect(screen.getByText(/waiting for the first message/)).toBeInTheDocument();
  });

  it('Codex: a sandbox select without full access, and the launch body carries the tool, the model and the sandbox', async () => {
    const { calls } = stubFetch({ 'POST /owned/launch': { body: { ok: true, session: ownedDto({ hostKind: 'hc' }) } } });
    const { onLaunched } = open();
    await userEvent.click(screen.getByRole('radio', { name: /Terminal session/ }));
    await userEvent.selectOptions(screen.getByLabelText('Tool'), 'codex');
    const options = Array.from(screen.getByLabelText('Sandbox').querySelectorAll('option')).map((option) => option.getAttribute('value'));
    expect(options).toEqual(['', 'read-only', 'workspace-write']);
    await userEvent.selectOptions(screen.getByLabelText('Sandbox'), 'read-only');
    await userEvent.type(screen.getByLabelText('Model (optional)'), 'gpt-5.1');
    await userEvent.type(folder(), '/work/shop');
    await userEvent.click(launchButton());
    await waitFor(() => expect(onLaunched).toHaveBeenCalled());
    expect(calls.find((call) => call.path === '/owned/launch')?.body).toEqual({ hostKind: 'hc', tool: 'codex', cwd: '/work/shop', model: 'gpt-5.1', permissionMode: 'read-only' });
  });

  it('keeps the tool in the address and restores it from there; changing the tool empties the model and mode of the previous one', async () => {
    const first = open();
    await userEvent.click(screen.getByRole('radio', { name: /Terminal session/ }));
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'haiku');
    await userEvent.selectOptions(screen.getByLabelText('Tool'), 'opencode');
    await waitFor(() => expect(first.url.map.get('tool')).toBe('opencode'));
    expect(first.url.map.get('model')).toBe('');
    first.unmount();
    open({}, { new: '1', host: 'terminal', tool: 'codex', perm: 'workspace-write', model: 'gpt-5.1' });
    expect(screen.getByLabelText('Tool')).toHaveValue('codex');
    expect(screen.getByLabelText('Sandbox')).toHaveValue('workspace-write');
    expect(screen.getByLabelText('Model (optional)')).toHaveValue('gpt-5.1');
  });

  it('a refused launch (a tool that is not installed) is written with its fix', async () => {
    stubFetch({ 'POST /owned/launch': { status: 422, body: { ok: false, error: { code: 'tool-not-found', message: 'Codex could not be started: not found on PATH', hint: 'put it on the PATH of herdr-core' } } } });
    open();
    await userEvent.click(screen.getByRole('radio', { name: /Terminal session/ }));
    await userEvent.selectOptions(screen.getByLabelText('Tool'), 'codex');
    await userEvent.type(folder(), '/work/shop');
    await userEvent.click(launchButton());
    expect(await screen.findByText(/not found on PATH/)).toBeInTheDocument();
    expect(screen.getByText(/PATH of herdr-core/)).toBeInTheDocument();
  });
});

describe('New session dialog: an older model id before the /models answer (#200)', () => {
  const ID = 'us.anthropic.claude-haiku-4-5-20251001-v1:0';
  const models = (choices: { value: string; label: string; hint: string }[], note = '') => ({ body: { ok: true, provider: { kind: 'bedrock', evidence: [] }, choices, note } });

  it('a model of the address is kept while /models loads, then stays selected when it is offered (and stays in the address)', async () => {
    let release: (answer: ReturnType<typeof models>) => void = () => undefined;
    const gate = new Promise<ReturnType<typeof models>>((resolve) => (release = resolve));
    stubFetch({ 'GET /models': () => gate });
    const { url } = open({}, { new: '1', host: 'web', model: ID });
    expect(screen.getByLabelText('Model')).toHaveValue(ID);
    release(models([{ value: ID, label: 'Haiku 4.5 (Bedrock id)', hint: 'h' }]));
    await waitFor(() => expect(screen.getByRole('option', { name: 'Haiku 4.5 (Bedrock id)' })).toBeInTheDocument());
    expect(screen.getByLabelText('Model')).toHaveValue(ID);
    expect(url.map.get('model')).toBe(ID);
    expect(screen.queryByText(/not used/)).not.toBeInTheDocument();
  });

  it('a remembered model that the provider does not offer falls back to Default WITH a notice naming the id and the reason', async () => {
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify({ hostKind: 'stream-json', model: ID, permissionMode: '' }));
    stubFetch({ 'GET /models': models([], 'provider unknown: set CLAUDE_CODE_USE_BEDROCK') });
    const { url } = open();
    expect(await screen.findByText(new RegExp(`${ID}.*provider unknown`))).toBeInTheDocument();
    expect(screen.getByLabelText('Model')).toHaveValue('');
    // The address follows the dialog from an effect that runs after the notice is drawn (seen red on windows CI, line 311).
    await waitFor(() => expect(url.map.get('model')).toBe(''));
    // The remembered choice is replaced too, so the next dialog does not repeat the notice.
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(LAUNCH_STORAGE_KEY) ?? '{}').model).toBe(''));
  });

  it('a failed /models falls back to Default with the not-checked notice, never silently', async () => {
    stubFetch({ 'GET /models': { status: 500, body: { ok: false, error: { code: 'x', message: 'boom', hint: 'retry' } } } });
    open({}, { new: '1', host: 'web', model: ID });
    expect(await screen.findByText(new RegExp(`${ID}.*Older versions were not checked`))).toBeInTheDocument();
    expect(screen.getByLabelText('Model')).toHaveValue('');
  });
});

describe('New session dialog: the page action launchOwned', () => {
  it('a page that did not wire it says how to wire it in the dialog, sends nothing, and Launch can be pressed again', async () => {
    const { calls } = stubFetch({});
    renderBare(<UrlParamContext.Provider value={addressOf()}><NewSessionDialog ownedError={null} ownedErrorText="" onClose={vi.fn()} onLaunched={vi.fn()} /></UrlParamContext.Provider>);
    await userEvent.type(folder(), '/work/shop');
    await userEvent.click(launchButton());
    expect(await screen.findByText(/does not run \$actions\.launchOwned/)).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    expect(launchButton()).toBeEnabled();
  });

  it('an action that sent nothing (a launch is still running) is said in the dialog, which stays open and can launch again', async () => {
    stubFetch({});
    const launchOwned = vi.fn().mockResolvedValue(undefined);
    const onLaunched = vi.fn();
    renderWithFeed(<UrlParamContext.Provider value={addressOf()}><NewSessionDialog ownedError={null} ownedErrorText="" onClose={vi.fn()} onLaunched={onLaunched} /></UrlParamContext.Provider>, { load: ['models'], actions: { launchOwned } });
    await userEvent.type(folder(), '/work/shop');
    await userEvent.click(launchButton());
    expect(await screen.findByText(/The request was not sent: the same action is still running/)).toBeInTheDocument();
    expect(onLaunched).not.toHaveBeenCalled();
    expect(launchButton()).toBeEnabled();
  });
});
