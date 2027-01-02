import { UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { act, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { focusByKeyboard, hoverTip, liveTooltip } from '../detail/status/liveTooltip.js';
import { LAUNCH_STORAGE_KEY } from '../logic/forms/launchForm.js';
import { ownedDto } from '#commons/situations/sessions.js';
import { renderWithActions as renderWithFeed, stubFetch } from '../owned/testActions.js';
import { NewSessionDialog } from './NewSessionDialog.js';

// The page reads the model versions at mount (page source `models`): the stand-in does the same through the stubbed fetch.
const render = (ui: ReactElement) => renderWithFeed(ui, { load: ['models'] });

beforeEach(() => {
  window.localStorage.clear();
  stubFetch({});
});
afterEach(() => vi.unstubAllGlobals());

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

function open(address: Record<string, string> = {}) {
  const url = addressOf(address);
  render(
    <UrlParamContext.Provider value={url}>
      <NewSessionDialog ownedError={null} ownedErrorText="" onClose={vi.fn()} onLaunched={vi.fn()} />
    </UrlParamContext.Provider>,
  );
  return { url };
}

const launchButton = (): HTMLElement => screen.getByRole('button', { name: 'Launch' });
const folder = (): HTMLInputElement => screen.getByLabelText('Folder');

describe('New session dialog: the host cards (F1)', () => {
  it('show the icon and the title only; the description is the tooltip, on hover and on keyboard focus', () => {
    open();
    // The card is the label of its radio: the icon and the title, nothing else (the description only lives in the tooltip).
    expect(['Web session', 'Terminal session', 'Background session'].map((title) => screen.getByRole('radio', { name: new RegExp(title) }).closest('label')?.textContent)).toEqual(['Web session', 'Terminal session', 'Background session']);
    focusByKeyboard(screen.getByRole('radio', { name: /Web session/ }));
    expect(liveTooltip()).toHaveTextContent(/structured log, permission requests answered in this page, no terminal/);
    hoverTip(screen.getByRole('radio', { name: /Terminal session/ }).closest('label') as HTMLElement);
    expect(liveTooltip()).toHaveTextContent(/permission requests are answered in that terminal, not here/);
  });
});

describe('New session dialog: the two selects sit on one line (F2)', () => {
  it('has no hint line above the Permission mode select: its explanation is a tooltip', async () => {
    open();
    // No hint line in the field: it holds its label and its select only (the hint is read from the tooltip below).
    expect(screen.getByLabelText('Permission mode').closest('div')?.textContent).not.toContain('You can change it later');
    const fieldOf = (element: HTMLElement): HTMLElement => element.closest('div') as HTMLElement;
    expect(fieldOf(screen.getByLabelText('Permission mode')).children).toHaveLength(fieldOf(screen.getByLabelText('Model')).children.length);
    focusByKeyboard(screen.getByLabelText('Permission mode'));
    expect(liveTooltip()).toHaveTextContent('You can change it later from the session header.');
    await userEvent.click(screen.getByRole('radio', { name: /Terminal session/ }));
    focusByKeyboard(screen.getByLabelText('Model'));
    focusByKeyboard(screen.getByLabelText('Permission mode'));
    expect(liveTooltip()).toHaveTextContent('Applied when Claude Code starts in the terminal.');
  });
});

describe('New session dialog: the folder check (F4)', () => {
  it('says a path that does not exist, keeps Launch disabled, clears when the path becomes valid; one request per settled path', async () => {
    const { calls } = stubFetch({
      'GET /folders/check': (call) => ({ body: { ok: true, path: 'x', exists: !call.query.includes('nope'), isDirectory: true } }),
    });
    open();
    await userEvent.type(folder(), '/work/nope');
    expect(await screen.findByRole('alert')).toHaveTextContent('This folder does not exist: /work/nope');
    expect(launchButton()).toBeDisabled();
    // Typed fast: the debounce sent only the settled path, not one request per key.
    expect(calls.filter((call) => call.path === '/folders/check')).toHaveLength(1);
    await userEvent.clear(folder());
    await userEvent.type(folder(), '/work/shop');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(launchButton()).toBeEnabled();
  });

  it('a file is not a folder', async () => {
    stubFetch({ 'GET /folders/check': { body: { ok: true, path: '/work/a.txt', exists: true, isDirectory: false } } });
    open();
    await userEvent.type(folder(), '/work/a.txt');
    expect(await screen.findByRole('alert')).toHaveTextContent('This path is a file, not a folder: /work/a.txt');
    expect(launchButton()).toBeDisabled();
  });

  it('a check that failed says so with its cause, and does not block the launch (the daemon checks too)', async () => {
    stubFetch({ 'GET /folders/check': { status: 403, body: { ok: false, error: { code: 'folder-unreadable', message: "the folder '/work/x' cannot be read (EACCES)", hint: 'check the permissions' } } } });
    open();
    await userEvent.type(folder(), '/work/x');
    expect(await screen.findByText(/The folder could not be checked: the folder .* cannot be read \(EACCES\)\. check the permissions/)).toBeInTheDocument();
    expect(launchButton()).toBeEnabled();
  });

  it('never shows the answer of another path: a new path is unknown until its own answer', async () => {
    stubFetch({ 'GET /folders/check': (call) => ({ body: { ok: true, path: 'x', exists: !call.query.includes('nope'), isDirectory: true } }) });
    open();
    await userEvent.type(folder(), '/work/nope');
    expect(await screen.findByRole('alert')).toHaveTextContent('does not exist');
    await userEvent.type(folder(), '2');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks nothing for a path the form already refuses', async () => {
    const { calls } = stubFetch({});
    open();
    await userEvent.type(folder(), 'relative/dir');
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(calls.filter((call) => call.path === '/folders/check')).toHaveLength(0);
  });
});

describe('New session dialog: its state lives in the address (F5)', () => {
  it('writes new=1 and every change into the address, other parameters untouched', async () => {
    const { url } = open({ session: 'abc' });
    expect(Object.fromEntries(url.map)).toEqual({ session: 'abc', new: '1', host: 'web', model: '', perm: '' });
    await userEvent.click(screen.getByRole('radio', { name: /Terminal session/ }));
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'opus');
    await userEvent.selectOptions(screen.getByLabelText('Permission mode'), 'plan');
    await userEvent.type(folder(), '/work/shop');
    await userEvent.type(screen.getByLabelText('Name (optional)'), 'fix');
    expect(Object.fromEntries(url.map)).toEqual({ session: 'abc', new: '1', host: 'terminal', model: 'opus', perm: 'plan', folder: '/work/shop', name: 'fix' });
    await userEvent.clear(screen.getByLabelText('Name (optional)'));
    expect(url.map.has('name')).toBe(false);
  });

  it('opens with the values of the address, which win over the remembered choices, without rewriting what is remembered', () => {
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify({ hostKind: 'hc', model: 'haiku', permissionMode: 'plan' }));
    open({ new: '1', host: 'bg', model: 'opus', perm: '', folder: '/work/shop', name: 'fix' });
    expect(screen.getByRole('radio', { name: /Background session/ })).toBeChecked();
    expect(screen.getByLabelText('Model')).toHaveValue('opus');
    expect(screen.getByLabelText('Permission mode')).toHaveValue('');
    expect(folder().value).toBe('/work/shop');
    expect(screen.getByLabelText('Name (optional)')).toHaveValue('fix');
    expect(JSON.parse(window.localStorage.getItem(LAUNCH_STORAGE_KEY) ?? '{}')).toEqual({ hostKind: 'hc', model: 'haiku', permissionMode: 'plan' });
    expect(screen.queryByText(/The address holds/)).toBeNull();
  });

  it('an invalid value in the address is said in the dialog, and the remembered choice is used', () => {
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify({ hostKind: 'hc', model: 'haiku', permissionMode: '' }));
    const { url } = open({ new: '1', host: 'cloud', model: 'not a model!' });
    expect(screen.getByText(/The address holds host=cloud/)).toBeInTheDocument();
    expect(screen.getByText(/The address holds model=not a model!/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Terminal session/ })).toBeChecked();
    expect(screen.getByLabelText('Model')).toHaveValue('haiku');
    // The address now says what the dialog really holds.
    expect(url.get('host')).toBe('terminal');
    expect(url.get('model')).toBe('haiku');
  });
});

describe('New session dialog: model versions (D57, #188)', () => {
  it('offers the latest aliases and the 5.x versions with their labels, and the hint of the selected one is the tooltip, not inline text', async () => {
    open();
    const model = screen.getByLabelText('Model');
    const labels = Array.from((model as HTMLSelectElement).options).map((option) => option.textContent);
    expect(labels).toEqual(expect.arrayContaining(['Default (Claude Code decides)', 'Haiku (latest)', 'Sonnet (latest)', 'Opus (latest)', 'Haiku 5.5', 'Sonnet 5.5', 'Opus 5.5']));
    await userEvent.selectOptions(model, 'claude-sonnet-5-5');
    expect(model).toHaveValue('claude-sonnet-5-5');
    act(() => model.blur());
    focusByKeyboard(model);
    expect(liveTooltip()).toHaveTextContent(/claude-sonnet-5-5/);
  });

  it('launches with the exact version id', async () => {
    const { calls } = stubFetch({ 'POST /owned/launch': { body: { ok: true, session: ownedDto({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }) } } });
    open();
    await userEvent.type(folder(), '/work/shop');
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'claude-haiku-5-5');
    await userEvent.click(screen.getByRole('button', { name: 'Launch' }));
    await waitFor(() => expect(calls.some((call) => call.path === '/owned/launch')).toBe(true));
    expect(calls.find((call) => call.path === '/owned/launch')?.body).toMatchObject({ model: 'claude-haiku-5-5' });
  });
});

describe('New session dialog: YOLO (#192)', () => {
  it('selecting it shows the explicit warning as text of the dialog; another mode removes it', async () => {
    open();
    expect(document.querySelector('[data-yolo-warning]')).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('Permission mode'), 'bypassPermissions');
    const warning = document.querySelector('[data-yolo-warning]');
    expect(warning).toHaveTextContent(/every tool runs without asking/i);
    expect(warning).toHaveTextContent(/guardrails plugin still applies, but only to what its rules cover/i);
    await userEvent.selectOptions(screen.getByLabelText('Permission mode'), 'plan');
    expect(document.querySelector('[data-yolo-warning]')).toBeNull();
  });

  it('launches with bypassPermissions only after the user chose it, and does not remember it', async () => {
    const { calls } = stubFetch({ 'POST /owned/launch': { body: { ok: true, session: ownedDto({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }) } } });
    open();
    await userEvent.type(folder(), '/work/shop');
    await userEvent.selectOptions(screen.getByLabelText('Permission mode'), 'bypassPermissions');
    await userEvent.click(screen.getByRole('button', { name: 'Launch' }));
    await waitFor(() => expect(calls.some((call) => call.path === '/owned/launch')).toBe(true));
    expect(calls.find((call) => call.path === '/owned/launch')?.body).toMatchObject({ permissionMode: 'bypassPermissions' });
    expect(JSON.parse(window.localStorage.getItem(LAUNCH_STORAGE_KEY) ?? '{}').permissionMode).toBe('');
  });

  it('a link with perm=bypassPermissions does not select it and says why', () => {
    open({ new: '1', perm: 'bypassPermissions' });
    expect(screen.getByLabelText('Permission mode')).toHaveValue('');
    expect(document.querySelector('[data-yolo-warning]')).toBeNull();
    expect(screen.getByText(/cannot select it: choose it in the dialog yourself/)).toBeInTheDocument();
  });
});
