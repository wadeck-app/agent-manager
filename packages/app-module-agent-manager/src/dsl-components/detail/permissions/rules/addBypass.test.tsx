import { hoverTip, liveTooltip } from '#dsl-components/detail/status/liveTooltip.js';
import { fireEvent, render as renderBase, screen, waitFor, within, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { overview } from '#commons/situations/permissions.js';
import { stubFetch } from '#dsl-components/owned/testFetch.js';
import { DEFAULT_RATIONALE, permissionsOf, row } from '#dsl-components/detail/deps.js';
import type { CliGrantDto, RuleCategoryDto, SessionGrantsDto, SessionRulesDto } from '#dsl-components/detail/deps.js';
import { GuardrailsFeedProvider, type PageActions, type RulesSourceValue } from '../GuardrailsFeedContext.js';
import { PermissionsPanel } from '../PermissionsPanel.js';
import type { CliGrantsState, SessionGrantsFeed } from '../grants/useSessionGrants.js';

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
const outcome = (category: string, over: Record<string, unknown> = {}): Record<string, unknown> => ({ sessionId: SID, name: 'shop-owner', category, status: 'granted', code: '', text: `Granted ${category} (10m)`, id: 'c0ffee01', cwd: '/w/shop', ...over });
const answer = (results: Record<string, unknown>[], mode = '10m'): Record<string, unknown> => ({ ok: true, sessionId: SID, mode, results, counts: { granted: results.filter((item) => item['status'] === 'granted').length, refused: 0, failed: 0, 'not-attempted': 0 } });
const added = answer([outcome('rm')]);

const okCli = (grants: CliGrantDto[] = []): CliGrantsState => ({ kind: 'ok', data: data(grants) });

async function openDialog(): Promise<HTMLElement> {
  fireEvent.click(screen.getByRole('button', { name: 'Add bypass' }));
  return screen.findByRole('dialog', { name: 'Add a bypass' });
}

/** Adds a category to the selection from the autocompleted field: its name is typed (that narrows the list), then the option is clicked; it shows as a removable tag. */
async function pickCategory(dialog: HTMLElement, name: string): Promise<void> {
  const combobox = within(dialog).getByRole('combobox', { name: /category/i });
  fireEvent.change(combobox, { target: { value: name } });
  fireEvent.click(await screen.findByRole('option', { name: new RegExp(`^${name}:`) }));
  await waitFor(() => expect(within(within(dialog).getByRole('group', { name: 'Categories' })).getByText(name)).toBeInTheDocument());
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
    const combobox = await within(dialog).findByRole('combobox', { name: /category/i });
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
    // The hint of the reason is a tooltip, not a standing line.
    expect(within(dialog).getByLabelText('Reason (optional)')).toBeInTheDocument();
    hoverTip(within(dialog).getByLabelText('Reason (optional)'));
    expect(liveTooltip().textContent).toContain('plain text');
    await pickCategory(dialog, 'rm');
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled();
  });

  it('the confirm line names EVERY category, the duration, the session and the folder, and follows the choices', async () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />);
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    expect(within(dialog).getByRole('group', { name: 'Allow rm once in shop-owner (/w/shop)' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('radio', { name: '30 min' }));
    expect(within(dialog).getByRole('group', { name: 'Allow rm for 30 min in shop-owner (/w/shop)' })).toBeInTheDocument();
    await pickCategory(dialog, 'git-push');
    expect(within(dialog).getByRole('group', { name: 'Allow rm, git-push for 30 min in shop-owner (/w/shop)' })).toBeInTheDocument();
    // rm is a quick chip: pressing it again removes it.
    fireEvent.click(within(dialog).getByRole('button', { name: 'rm' }));
    expect(within(dialog).getByRole('group', { name: 'Allow git-push for 30 min in shop-owner (/w/shop)' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove git-push' }));
    expect(within(dialog).queryByRole('group', { name: /^Allow / })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled();
  });

  it('each category name shows ONCE in the form (its chip) and ONCE in the confirm sentence: no tag list, no coverage line', async () => {
    stubFetch({ ...CSRF });
    const quick = rules({ categories: [rule('git-commit-push'), rule('rm'), rule('kill'), rule('git-push')] });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, quick);
    const dialog = await openDialog();
    for (const name of ['git-commit-push', 'rm', 'kill']) {
      fireEvent.click(within(dialog).getByRole('button', { name }));
    }
    expect(within(dialog).getByRole('group', { name: 'Allow git-commit-push, rm, kill once in shop-owner (/w/shop)' })).toBeInTheDocument();
    // One text node at a time (chips are glued together in textContent), the sr-only tooltips left out: they hold no category name.
    const copy = dialog.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('[role="tooltip"]').forEach((node) => node.remove());
    const nodes: string[] = [];
    for (const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT); walker.nextNode(); ) {
      nodes.push(walker.currentNode.textContent ?? '');
    }
    // 2 = the chip + the confirm sentence. Before AGENT-74: git-commit-push 4, rm 3, kill 3 (chip, tag, sentence, plus the coverage line for git-commit-push).
    for (const name of ['git-commit-push', 'rm', 'kill']) {
      // Whole words only: "rm" is also inside "confirm" of the intro line.
      expect(nodes.reduce((total, node) => total + (node.match(new RegExp(`(?<![\\w-])${name}(?![\\w-])`, 'g'))?.length ?? 0), 0), name).toBe(2);
    }
  });

  it('with nothing chosen the button is off with a visible reason', async () => {
    stubFetch({ ...CSRF });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />);
    const dialog = await openDialog();
    await within(dialog).findByRole('combobox', { name: /category/i });
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled();
    fireEvent.mouseEnter(within(dialog).getByRole('button', { name: 'Add bypass' }).parentElement as HTMLElement);
    fireEvent.focus(within(dialog).getByRole('button', { name: 'Add bypass' }));
    expect((await screen.findAllByText('Choose at least one category to bypass.')).length).toBeGreaterThan(0);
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
    await waitFor(() => expect(addBypass).toHaveBeenCalledWith({ sessionId: SID, categories: ['rm'], mode: 'once', rationale: DEFAULT_RATIONALE }));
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
    expect(addBypass).toHaveBeenCalledWith({ sessionId: SID, categories: ['rm'], mode: '10m', rationale: 'clean the build folder' });
    expect(screen.getByRole('status')).toHaveTextContent('Added a rm bypass for 10 min (c0ffee01). It is listed below.');
    expect(reload).toHaveBeenCalled();
  });


  it('sends SEVERAL categories in ONE call (one PIN) and says what was added for each', async () => {
    const addBypass = vi.fn().mockResolvedValue(answer([outcome('rm', { id: 'c0ffee01' }), outcome('git-push', { id: 'c0ffee02' })]));
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules(), vi.fn(async () => undefined), { addBypass });
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    await pickCategory(dialog, 'git-push');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a bypass' })).toBeNull());
    expect(addBypass).toHaveBeenCalledTimes(1);
    expect(addBypass).toHaveBeenCalledWith({ sessionId: SID, categories: ['rm', 'git-push'], mode: 'once', rationale: DEFAULT_RATIONALE });
    expect(screen.getByRole('status')).toHaveTextContent('Added 2 bypasses (rm, git-push) for 10 min (c0ffee01, c0ffee02). They are listed below.');
  });

  it('a partial failure closes the dialog on what was granted and names, for each category that was not, what happened and the fix', async () => {
    const refused = outcome('git-push', { status: 'refused', code: 'spam-lock', text: 'The plugin refuses new bypasses for this session for a moment: too many requests. Wait a minute and retry.', id: undefined });
    const addBypass = vi.fn().mockResolvedValue({ ...answer([outcome('rm'), refused]), counts: { granted: 1, refused: 1, failed: 0, 'not-attempted': 0 } });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules(), vi.fn(async () => undefined), { addBypass });
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    await pickCategory(dialog, 'git-push');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a bypass' })).toBeNull());
    expect(screen.getByRole('status')).toHaveTextContent('Added a rm bypass for 10 min');
    expect(screen.getByRole('alert')).toHaveTextContent('Not granted: git-push: The plugin refuses new bypasses for this session for a moment: too many requests. Wait a minute and retry.');
  });

  it('when NOTHING was granted the dialog stays open with one line per category, and the choices and the reason are kept for a retry', async () => {
    const results = [
      outcome('rm', { status: 'failed', code: 'pin-expired', text: 'The PIN was entered more than 10 minutes ago: enter it again and retry.', id: undefined }),
      outcome('git-push', { status: 'not-attempted', code: 'pin-expired', text: 'Not attempted: the PIN access token expired while the request ran. Enter the PIN again and retry the remaining bypasses.', id: undefined }),
    ];
    const addBypass = vi.fn().mockResolvedValue({ ...answer(results), counts: { granted: 0, refused: 0, failed: 1, 'not-attempted': 1 } });
    render(<PermissionsPanel session={session} feed={feed(okCli())} />, rules(), vi.fn(async () => undefined), { addBypass });
    const dialog = await openDialog();
    await pickCategory(dialog, 'rm');
    await pickCategory(dialog, 'git-push');
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'because' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    const lines = await within(dialog).findByRole('list', { name: 'Not granted' });
    expect(within(lines).getAllByRole('listitem').map((item) => item.textContent)).toEqual([`rm: ${results[0]?.['text'] as string}`, `git-push: ${results[1]?.['text'] as string}`]);
    expect(screen.getByRole('dialog', { name: 'Add a bypass' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
    expect(within(dialog).getByLabelText(/Reason/)).toHaveValue('because');
    expect(within(within(dialog).getByRole('group', { name: 'Categories' })).getByText('git-push')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled();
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
    const addBypass = vi.fn().mockResolvedValue(answer([outcome('rm', { text: 'Granted rm (10m). The audit line could not be written to /c/audit: EACCES. The bypass state is as the plugin left it.' })]));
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
