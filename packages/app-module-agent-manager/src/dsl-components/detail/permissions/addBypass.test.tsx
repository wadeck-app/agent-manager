import { fireEvent, render as renderBase, screen, waitFor, within, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { overview } from '@/dsl-components/logic/permissionsFixtures.js';
import { stubFetch } from '@/dsl-components/owned/testFetch.js';
import { DEFAULT_RATIONALE, permissionsOf, row } from '../deps.js';
import type { CliGrantDto, RuleCategoryDto, SessionGrantsDto, SessionRulesDto } from '../deps.js';
import { GuardrailsFeedProvider, type PageActions, type RulesSourceValue } from './GuardrailsFeedContext.js';
import { PermissionsPanel } from './PermissionsPanel.js';
import type { CliGrantsState, SessionGrantsFeed } from './useSessionGrants.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

const SID = '00000000-0000-4000-8000-000000000001';
const session = row({ sessionId: SID, cwd: '/w/shop', displayName: 'shop-owner' });
const cliGrant = (id: string, over: Partial<CliGrantDto> = {}): CliGrantDto => ({ id, category: 'rm', mode: 'once', sessionId: SID, expiresAt: Date.now() + 600_000, remainingMs: 600_000, remainingText: '10 min', usesLeft: 1, reason: 'clean', origin: null, ...over });
const data = (grants: CliGrantDto[]): SessionGrantsDto => ({ ok: true, code: '', sessionId: SID, cwd: '/w/shop', cwdNote: '', grants, errorText: '' });

function feed(cli: CliGrantsState, extra: Partial<SessionGrantsFeed> = {}): SessionGrantsFeed {
  const files = overview([]);
  return { overview: files, view: permissionsOf(files, SID, session.cwd), error: '', loading: false, reload: vi.fn(), cli, ...extra };
}

const rule = (name: string, over: Partial<RuleCategoryDto> = {}): RuleCategoryDto => ({ name, decision: 'deny', source: 'default', bypassable: true, hardcoded: false, ...over });
const rules = (over: Partial<SessionRulesDto> = {}): SessionRulesDto => ({
  ok: true,
  code: '',
  sessionId: SID,
  cwd: '/w/shop',
  cwdNote: '',
  configPath: '/w/shop/.claude/guardrails.json',
  configPresent: false,
  configError: '',
  categories: [rule('rm'), rule('git-push', { decision: 'ask', source: 'config' }), rule('ssh-config', { bypassable: false, hardcoded: true, source: 'hardcoded' })],
  errorText: '',
  ...over,
});

/** `render` with the `rules` page source answered (the Workspace gives it to the panel; the panel requests nothing). */
function render(ui: ReactElement, source: RulesSourceValue | undefined = rules(), onRefresh: (name?: string) => Promise<void> = vi.fn(async () => undefined), actions: PageActions = {}): RenderResult {
  return renderBase(
    <GuardrailsFeedProvider guardrails={overview([])} grants={undefined} rules={source} backgroundTasks={undefined} models={undefined} owned={undefined} onRefresh={onRefresh} actions={actions}>
      {ui}
    </GuardrailsFeedProvider>,
  );
}

const CSRF = { 'GET /csrf': { body: { header: 'x-agent-manager-csrf', token: 't' } } };
const added = { ok: true, id: 'c0ffee01', category: 'rm', mode: '10m', sessionId: SID, cwd: '/w/shop', expiresAt: Date.now() + 600_000, origin: 'ui', auditError: '' };

const okCli = (grants: CliGrantDto[] = []): CliGrantsState => ({ kind: 'ok', data: data(grants) });

async function openDialog(): Promise<HTMLElement> {
  fireEvent.click(screen.getByRole('button', { name: 'Add bypass' }));
  return screen.findByRole('dialog', { name: 'Add a bypass' });
}

/** Chooses a category in the autocompleted field: its name is typed (that narrows the list, whatever was chosen before), then the option is clicked. */
async function pickCategory(dialog: HTMLElement, name: string): Promise<void> {
  const combobox = within(dialog).getByRole('combobox', { name: /Category/ });
  fireEvent.change(combobox, { target: { value: name } });
  fireEvent.click(await screen.findByRole('option', { name: new RegExp(`^${name}:`) }));
  await waitFor(() => expect((combobox as HTMLInputElement).value).toMatch(new RegExp(`^${name}:`)));
}

describe('Add bypass: the control', () => {
  it('is enabled when the admin CLI answers, and opens the dialog; no flag, no tooltip about a pending API', async () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />);
    expect(screen.getByRole('button', { name: 'Add bypass' })).toBeEnabled();
    expect(document.querySelector('[data-write-control]')).toBeNull();
    await openDialog();
  });

  it('is off, with the reason in words, when the admin CLI is not installed (nothing can grant without it)', () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed({ kind: 'missing', text: 'w-guardrails is not installed (looked in C:\\x).' })} />);
    expect(screen.getByRole('button', { name: 'Add bypass' })).toBeDisabled();
    expect(screen.getByText(/Add bypass needs the w-guardrails admin CLI/)).toBeInTheDocument();
  });
});

describe('Add bypass: the dialog', () => {
  it('lists only the bypassable categories with their current decision, the four modes with once selected, and offers an optional reason', async () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />);
    const dialog = await openDialog();
    // Two categories: none is chosen, the button asks to choose, and the list is alphabetical without the one that cannot be bypassed.
    const combobox = await within(dialog).findByRole('combobox', { name: /Category/ });
    expect(combobox).toHaveValue('');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled());
    fireEvent.focus(combobox);
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['git-push: asks (config)', 'rm: denied (default)']);
    const modes = within(dialog).getByRole('radiogroup', { name: 'Duration' });
    expect(within(modes).getAllByRole('radio').map((button) => button.textContent)).toEqual(['once', '10 min', '30 min', '4 h']);
    expect(within(modes).getByRole('radio', { name: 'once' })).toBeChecked();
    // Single choice: only the chosen one is checked and filled.
    expect(within(modes).getByRole('radio', { name: '10 min' })).not.toBeChecked();
    fireEvent.click(within(modes).getByRole('radio', { name: '4 h' }));
    expect(within(modes).getByRole('radio', { name: '4 h' })).toBeChecked();
    expect(within(modes).getByRole('radio', { name: 'once' })).not.toBeChecked();
    expect(within(dialog).getByText(/stored as plain text/)).toBeInTheDocument();
    await pickCategory(dialog, 'rm');
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled();
  });

  it('the confirm line names the category, the duration, the session and the folder, and follows the choices', async () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />);
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    expect(within(dialog).getByText('Allow rm once in shop-owner (/w/shop)')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('radio', { name: '30 min' }));
    expect(within(dialog).getByText('Allow rm for 30 min in shop-owner (/w/shop)')).toBeInTheDocument();
    await pickCategory(dialog, 'git-push');
    expect(within(dialog).getByText('Allow git-push for 30 min in shop-owner (/w/shop)')).toBeInTheDocument();
  });

  it('a reason that is too long or has a line break keeps the button off and says why', async () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />);
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    const reason = within(dialog).getByLabelText(/Reason/);
    fireEvent.change(reason, { target: { value: 'x'.repeat(301) } });
    expect(within(dialog).getByText('The reason has 301 characters, the limit is 300.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled();
    fireEvent.change(reason, { target: { value: 'clean the build folder' } });
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled();
  });

  // User, 2026-12-11: the justification is not required. Without one the journal says where the bypass came from.
  it('Add bypass is enabled with no reason and sends the default one', async () => {
    const addBypass = vi.fn().mockResolvedValue(added);
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules(), vi.fn(async () => undefined), { addBypass });
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    expect(within(dialog).getByLabelText(/Reason/)).not.toBeRequired();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await waitFor(() => expect(addBypass).toHaveBeenCalledWith({ sessionId: SID, category: 'rm', mode: 'once', rationale: DEFAULT_RATIONALE }));
  });

  it('runs the page action with session, category, mode and reason, then closes, says what was added and reloads the list', async () => {
    const reload = vi.fn();
    const addBypass = vi.fn().mockResolvedValue(added);
    render(<PermissionsPanel session={session} feed={feed(okCli(), { reload })} />, rules(), vi.fn(async () => undefined), { addBypass });
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    fireEvent.click(within(dialog).getByRole('radio', { name: '10 min' }));
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'clean the build folder' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a bypass' })).toBeNull());
    expect(addBypass).toHaveBeenCalledWith({ sessionId: SID, category: 'rm', mode: '10m', rationale: 'clean the build folder' });
    expect(screen.getByRole('status')).toHaveTextContent('Added a rm bypass for 10 min (c0ffee01). It is listed below.');
    expect(reload).toHaveBeenCalled();
  });


  // User feedback 2026-12-06: every button gives feedback. Add bypass is busy (aria-busy) while the PIN and the plugin answer.
  it('Add bypass is busy while the request runs', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const addBypass = vi.fn(async () => {
      await gate;
      return added;
    });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules(), vi.fn(async () => undefined), { addBypass });
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'clean the build folder' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /Add bypass/ })).toHaveAttribute('aria-busy', 'true'));
    release();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a bypass' })).toBeNull());
  });
  it('a refusal (PIN expired, not bypassable ...) is an alert in the dialog with the server text; the dialog stays, nothing claims success', async () => {
    const reload = vi.fn();
    const addBypass = vi.fn().mockRejectedValue(Object.assign(new Error('The PIN was entered more than 10 minutes ago: enter it again and retry. The plugin said: elevation-required'), { status: 409 }));
    render(<PermissionsPanel session={session} feed={feed(okCli(), { reload })} />, rules(), vi.fn(async () => undefined), { addBypass });
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'because' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('The PIN was entered more than 10 minutes ago: enter it again and retry. The plugin said: elevation-required');
    expect(screen.getByRole('dialog', { name: 'Add a bypass' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
    // The reason stays: a retry is one click.
    expect(within(dialog).getByLabelText(/Reason/)).toHaveValue('because');
  });

  it('a page that did not wire the action says how to wire it in the dialog, which stays open with the reason, and sends nothing', async () => {
    const { calls } = stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />);
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'because' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/does not run \$actions\.addBypass/);
    expect(screen.getByRole('dialog', { name: 'Add a bypass' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
    expect(within(dialog).getByLabelText(/Reason/)).toHaveValue('because');
    expect(calls.filter((call) => call.method === 'POST')).toEqual([]);
  });

  it('an action that sent nothing (the same one still runs) says it was not sent, keeps the dialog and leaves the button not busy', async () => {
    const addBypass = vi.fn().mockResolvedValue(undefined);
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules(), vi.fn(async () => undefined), { addBypass });
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/The request was not sent: the same action is still running/);
    expect(screen.getByRole('dialog', { name: 'Add a bypass' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).not.toHaveAttribute('aria-busy', 'true');
  });

  it('an audit warning of the server is shown next to the success', async () => {
    const addBypass = vi.fn().mockResolvedValue({ ...added, auditError: 'The audit line could not be written to /c/audit: EACCES. The bypass state is as the plugin left it.' });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules(), vi.fn(async () => undefined), { addBypass });
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'because' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a bypass' })).toBeNull());
    expect(screen.getByRole('status')).toHaveTextContent('Added a rm bypass');
    expect(screen.getByRole('alert')).toHaveTextContent('The audit line could not be written');
  });

  it('the rules that cannot be read are said in the dialog and the submit stays off', async () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules({ ok: false, code: 'bad-output', categories: [], errorText: 'The w-guardrails admin CLI answered something that is not its contract. Update the plugin.' }));
    const dialog = await openDialog();
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('The categories could not be read from the plugin: The w-guardrails admin CLI answered something that is not its contract. Update the plugin.');
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled();
  });

  it('Cancel sends nothing', async () => {
    const addBypass = vi.fn().mockResolvedValue(added);
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules(), vi.fn(async () => undefined), { addBypass });
    const dialog = await openDialog();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Add a bypass' })).toBeNull();
    expect(addBypass).not.toHaveBeenCalled();
  });
});

describe('the Rules section', () => {
  it('the refresh button of the panel re-runs the rules source with the other two (it is not on the 5 s tick)', () => {
    const onRefresh = vi.fn(async () => undefined);
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules(), onRefresh);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh the permissions' }));
    expect(onRefresh).toHaveBeenCalledWith('rules');
  });

  it('is collapsed by default; opened it lists category, decision, source and bypassable', async () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />);
    const toggle = await screen.findByRole('button', { name: /Rules/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('ssh-config')).toBeNull();
    fireEvent.click(toggle);
    const table = await screen.findByRole('table');
    const ssh = within(table).getByText('ssh-config').closest('tr') as HTMLElement;
    expect(ssh).toHaveTextContent('denied');
    expect(ssh).toHaveTextContent('hardcoded');
    expect(ssh).toHaveTextContent('no bypass');
    const push = within(table).getByText('git-push').closest('tr') as HTMLElement;
    expect(push).toHaveTextContent('asks');
    expect(push).toHaveTextContent('config');
    expect(push).toHaveTextContent('bypassable');
  });

  it('a config error is a visible notice even while the section is collapsed, with the file and the text', async () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules({ configPresent: true, configError: 'Unexpected token } in JSON at position 41' }));
    const notice = await screen.findByText(/The guardrails configuration of this folder has an error/);
    expect(notice).toHaveTextContent('Unexpected token } in JSON at position 41');
    expect(notice).toHaveTextContent('/w/shop/.claude/guardrails.json');
  });

  it('rules that cannot be read are said inside the opened section, never an empty table', async () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules({ ok: false, code: 'timeout', categories: [], errorText: 'The w-guardrails admin CLI did not answer within 10 s and was stopped.' }));
    fireEvent.click(await screen.findByRole('button', { name: /Rules/ }));
    expect(await screen.findByText(/The rules could not be read from the plugin: The w-guardrails admin CLI did not answer within 10 s/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('the list of the session shows origin and uses left', () => {
  it('a bypass made from the page says so, another origin is named, an older one says nothing', () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli([cliGrant('a1b2c3d4', { origin: 'ui', usesLeft: 1 }), cliGrant('b2c3d4e5', { origin: 'dialog', usesLeft: null, mode: 'ttl' }), cliGrant('c3d4e5f6', { origin: null })]))} />);
    const first = document.querySelector('[data-cli-grant="a1b2c3d4"]') as HTMLElement;
    // The origin and the id are in the tooltip of the row (not in the row itself).
    expect(first).toHaveTextContent('Added from this page, with your PIN');
    expect(first.querySelector('[data-grant-uses]')).toHaveTextContent('1 use left');
    const second = document.querySelector('[data-cli-grant="b2c3d4e5"]') as HTMLElement;
    expect(second).toHaveTextContent('dialog');
    // No use limit: nothing is said about uses.
    expect(second.querySelector('[data-grant-uses]')).toBeNull();
    expect(second).not.toHaveTextContent('no use limit');
    const third = document.querySelector('[data-cli-grant="c3d4e5f6"]') as HTMLElement;
    expect(third).not.toHaveTextContent('Origin');
  });
});
