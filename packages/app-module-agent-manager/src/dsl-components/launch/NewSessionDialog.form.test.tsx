import { UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { focusByKeyboard, hoverTip, liveTooltip } from '../detail/status/liveTooltip.js';
import { LAUNCH_STORAGE_KEY } from '../logic/launchForm.js';
import { stubFetch } from '../owned/testFetch.js';
import { NewSessionDialog } from './NewSessionDialog.js';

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
      map.set(key, value);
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
    const { url } = open({ new: '1', host: 'cloud', model: 'gpt' });
    expect(screen.getByText(/The address holds host=cloud/)).toBeInTheDocument();
    expect(screen.getByText(/The address holds model=gpt/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Terminal session/ })).toBeChecked();
    expect(screen.getByLabelText('Model')).toHaveValue('haiku');
    // The address now says what the dialog really holds.
    expect(url.get('host')).toBe('terminal');
    expect(url.get('model')).toBe('haiku');
  });
});
