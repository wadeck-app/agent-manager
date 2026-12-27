import { hoverTip, liveTooltip } from '#dsl-components/detail/status/liveTooltip.js';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PageActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { render as renderWithFeed } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { stubFetch as stubRoutes, type Call, type FakeAnswer } from '#dsl-components/owned/testFetch.js';
import { row } from '#commons/situations/sessions.js';
import type { BatchGrantResult, BatchRevokeResult, CliGrantDto, RuleCategoryDto, SessionGrantsDto, SessionRulesDto } from '#dsl-components/shared.js';
import { BatchAddBypassDialog } from './BatchAddBypassDialog.js';
import { BatchRemoveBypassDialog } from './BatchRemoveBypassDialog.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

type Route = FakeAnswer | ((call: Call) => FakeAnswer | Promise<FakeAnswer>);

// The page's `$actions.addBatchBypass` and `$actions.removeBatchBypass` runners (`$ctx.<name>`), answered from the same route table as the reads: the call is recorded in `calls`,
// a success is the body, a refusal (status 400 and up) rejects with the "message. hint" of the route, as the shell fetcher does.
let actions: PageActions = {};

/** The reads go through the stubbed `fetch`, the two writes through the page action runners. */
function stubFetch(routes: Record<string, Route>): { calls: Call[] } {
  const stub = stubRoutes(routes);
  const runner =
    (path: string) =>
    async (body: unknown): Promise<unknown> => {
      const call: Call = { method: 'POST', path, query: '', body, headers: {} };
      stub.calls.push(call);
      const route = routes[`POST ${path}`];
      if (route === undefined) {
        throw new Error(`unrouted test action POST ${path}`);
      }
      const answer = typeof route === 'function' ? await route(call) : route;
      if ((answer.status ?? 200) >= 400) {
        // The shell fetcher throws the top-level `message` of the body (the route kit puts the marked "message. hint" there), else the nested one.
        const { message, hint } = (answer.body as { error: { message: string; hint: string } }).error;
        const top = (answer.body as { message?: string }).message;
        throw Object.assign(new Error(top ?? `${message}. ${hint}`), { status: answer.status });
      }
      return answer.body;
    };
  actions = { addBatchBypass: runner('/guardrails/batch/grants'), removeBatchBypass: runner('/guardrails/batch/revoke') };
  return stub;
}

const render = (ui: ReactElement) => renderWithFeed(ui, { actions });

const CSRF = { 'GET /csrf': { body: { header: 'x-agent-manager-csrf', token: 't' } } };
const rule = (name: string, over: Partial<RuleCategoryDto> = {}): RuleCategoryDto => ({ name, decision: 'deny', source: 'default', bypassable: true, hardcoded: false, ...over });
const rulesOf = (sessionId: string, cwd: string, categories: RuleCategoryDto[]): SessionRulesDto => ({ ok: true, code: '', sessionId, cwd, cwdNote: '', configPath: '', configPresent: false, configError: '', categories, errorText: '' });

const shopA = row({ displayName: 'shop-owner', cwd: '/w/shop' });
const shopB = row({ displayName: 'shop-helper', cwd: '/w/shop' });
const api = row({ displayName: 'api-owner', cwd: '/w/api' });
const rows = [shopA, shopB, api];

const RULES = (id: string): string => `GET /guardrails/sessions/${id}/rules`;
const GRANTS = (id: string): string => `GET /guardrails/sessions/${id}/grants`;
const ADD = 'POST /guardrails/batch/grants';
// The refusal of the module for a token of an earlier run, as the route kit sends it to the shell fetcher (backend/csrf.ts, backend/routeKit.ts).
const STALE = {
  status: 403,
  body: {
    ok: false,
    error: { code: 'csrf-invalid', message: 'The X-Agent-Manager-Csrf token is not one issued by this module run', hint: 'Fetch a new token with GET /csrf and retry once. A script must not call this route (T-08).' },
    message: '[csrf-invalid] The X-Agent-Manager-Csrf token is not one issued by this module run. Fetch a new token with GET /csrf and retry once. A script must not call this route (T-08).',
  },
};
const REVOKE = 'POST /guardrails/batch/revoke';

/** The rules routes: /w/shop lifts rm and git-push, /w/api lifts rm and kill. Only the first session of a folder is asked. */
function rulesRoutes(): Record<string, FakeAnswer> {
  return {
    [RULES(shopA.sessionId)]: { body: rulesOf(shopA.sessionId, '/w/shop', [rule('rm'), rule('git-push'), rule('ssh-config', { bypassable: false, hardcoded: true })]) },
    [RULES(api.sessionId)]: { body: rulesOf(api.sessionId, '/w/api', [rule('rm'), rule('kill')]) },
  };
}

const granted = (target: typeof shopA, id: string, category = 'rm'): BatchGrantResult => ({ sessionId: target.sessionId, name: target.displayName, category, status: 'granted', code: '', text: `Granted ${category} (once)`, id });
const post = (calls: Call[], path: string): Call | undefined => calls.find((call) => call.method === 'POST' && call.path === path);

async function fillAndSubmit(dialog: HTMLElement): Promise<void> {
  await within(dialog).findByRole('group', { name: /Allow rm once in 3 sessions/ });
  fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: 'clean the build folders' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
}

describe('BatchAddBypassDialog', () => {
  it('shows the count and the names, asks the rules once per distinct folder, and lists only the categories that a bypass lifts in EVERY folder', async () => {
    const { calls } = stubFetch({ ...CSRF, ...rulesRoutes() });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 3 sessions' });
    for (const name of ['shop-owner', 'shop-helper', 'api-owner']) {
      expect(within(dialog).getByText(name)).toBeInTheDocument();
    }
    const combobox = await within(dialog).findByRole('combobox', { name: /category/i });
    // One category on offer is the choice: it is the chosen tag, and nothing is left to add in the list.
    await waitFor(() => expect(within(within(dialog).getByRole('group', { name: 'Categories' })).getByText('rm')).toBeInTheDocument());
    expect(combobox).toBeDisabled();
    expect(calls.filter((call) => call.path.endsWith('/rules')).map((call) => call.path).sort()).toEqual([`/guardrails/sessions/${shopA.sessionId}/rules`, `/guardrails/sessions/${api.sessionId}/rules`].sort());
    // /w/shop and /w/api differ: the categories left out are named, with the reason.
    expect(within(dialog).getByText('git-push, kill: not listed, not bypassable in every selected folder.')).toBeInTheDocument();
    // The reason is optional: a category to lift is all the button needs.
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled();
  });

  it('says how many folders are read while one is slow, keeps the button off, and offers the categories read so far', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const routes = rulesRoutes();
    stubFetch({
      ...CSRF,
      [RULES(shopA.sessionId)]: routes[RULES(shopA.sessionId)] as FakeAnswer,
      [RULES(api.sessionId)]: async () => {
        await gate;
        return routes[RULES(api.sessionId)] as FakeAnswer;
      },
    });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog', { name: 'Add a bypass to 3 sessions' });
    expect(await within(dialog).findByText('Reading the categories from the plugin: 1 of 2 folders...')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled();
    fireEvent.focus(within(dialog).getByRole('combobox', { name: /category/i }));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['git-push: denied (default)', 'rm: denied (default)']);
    release();
    await waitFor(() => expect(within(dialog).queryByText(/Reading the categories/)).not.toBeInTheDocument());
    await within(dialog).findByRole('group', { name: /Allow rm once in 3 sessions/ });
  });

  it('collapses the names above 5 sessions, lists them below', async () => {
    const many = Array.from({ length: 6 }, (_, index) => row({ displayName: `agent-${index}`, cwd: '/w/shop' }));
    stubFetch({ ...CSRF, [RULES(many[0]?.sessionId ?? '')]: { body: rulesOf('x', '/w/shop', [rule('rm')]) } });
    const { unmount } = render(<BatchAddBypassDialog rows={many} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    const disclosure = within(dialog).getByRole('button', { name: '6 sessions' });
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    expect(within(dialog).queryByRole('list', { name: 'Selected sessions' })).toBeNull();
    unmount();
    stubFetch({ ...CSRF, ...rulesRoutes() });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const listed = await screen.findByRole('dialog');
    expect(within(listed).queryByRole('button', { name: /^\d+ sessions?$/ })).toBeNull();
    expect(within(listed).getByRole('list', { name: 'Selected sessions' })).toBeInTheDocument();
  });

  it('a folder whose rules cannot be read is said, with its sessions: the server will refuse them one by one', async () => {
    stubFetch({
      ...CSRF,
      [RULES(shopA.sessionId)]: { body: rulesOf(shopA.sessionId, '/w/shop', [rule('rm')]) },
      [RULES(api.sessionId)]: { body: { ...rulesOf(api.sessionId, '/w/api', []), ok: false, code: 'timeout', errorText: 'The plugin did not answer in 10 s. Retry.' } },
    });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    const warning = await within(dialog).findByText(/The categories could not be read for 1 session./);
    const banner = warning.closest('[data-read-problems]') as HTMLElement;
    expect(banner).toHaveTextContent(/api-owner: The plugin did not answer in 10 s/);
    expect(banner).toHaveTextContent(/refuses them one by one/);
  });

  it('several folders that cannot be read make ONE banner: a line per folder, the fix they share once, no double full stop (QA3 R16)', async () => {
    const fail = (id: string, folder: string) => ({ body: { ...rulesOf(id, folder, []), ok: false, code: 'plugin-error', errorText: `--cwd "${folder}" does not exist. Pass the project directory that contains .claude/. Fix what the message says, then reload this page.` } });
    stubFetch({ ...CSRF, [RULES(shopA.sessionId)]: fail(shopA.sessionId, '/w/shop'), [RULES(api.sessionId)]: fail(api.sessionId, '/w/api') });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText(/The categories could not be read for 3 sessions./);
    const banners = dialog.querySelectorAll('[data-read-problems]');
    expect(banners).toHaveLength(1);
    const banner = banners[0] as HTMLElement;
    expect(banner.querySelectorAll('li')).toHaveLength(2);
    expect(banner.textContent?.match(/Fix what the message says/g)).toHaveLength(1);
    expect(banner.textContent).not.toContain('..');
  });

  // AGENT-79: less verbosity. The duration choices say what they are by themselves (once, 10 min...): the group keeps its accessible name, no visible caption, no intro, no standing hint.
  it('has no intro sentence, no visible Duration caption and no standing hint on the Reason (a tooltip instead)', async () => {
    stubFetch({ ...CSRF, ...rulesRoutes() });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('radiogroup', { name: 'Duration' })).toBeInTheDocument();
    expect(within(dialog).queryByText('Duration')).toBeNull();
    expect(within(dialog).queryByText(/Lift one or several|PIN once/)).toBeNull();
    expect(within(dialog).getByLabelText('Reason (optional)')).toBeInTheDocument();
    // Only the tooltip of the field holds the hint.
    hoverTip(within(dialog).getByLabelText('Reason (optional)'));
    expect(liveTooltip().textContent).toContain('plain text');
  });

  it('opens with the choices of the address and tells each category of the address that is not offered; onChoice follows every change', async () => {
    stubFetch({ ...CSRF, ...rulesRoutes() });
    const onChoice = vi.fn();
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} initial={{ categories: ['rm', 'ssh-config'], mode: '30m' }} notes={['1 session of the link does not exist any more (cccccccc): it is left out.']} onChoice={onChoice} />);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/does not exist any more \(cccccccc\)/)).toBeInTheDocument();
    expect(await within(dialog).findByRole('group', { name: 'Allow rm for 30 min in 3 sessions' })).toBeInTheDocument();
    expect(within(dialog).getByText('ssh-config is not offered for these sessions and was dropped.')).toBeInTheDocument();
    expect(within(dialog).getByRole('radio', { name: '30 min' })).toBeChecked();
    expect(onChoice).toHaveBeenLastCalledWith({ categories: ['rm', 'ssh-config'], mode: '30m' });
    fireEvent.click(within(dialog).getByRole('radio', { name: '4 h' }));
    expect(onChoice).toHaveBeenLastCalledWith({ categories: ['rm', 'ssh-config'], mode: '4h' });
  });

  it('the duration choices are single-selection radios: one checked, a click moves the choice', async () => {
    stubFetch({ ...CSRF, ...rulesRoutes() });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    const group = within(dialog).getByRole('radiogroup', { name: 'Duration' });
    const buttons = within(group).getAllByRole('radio');
    expect(buttons.filter((button) => button.getAttribute('aria-checked') === 'true')).toHaveLength(1);
    const chosen = buttons.find((button) => button.getAttribute('aria-checked') === 'true') as HTMLElement;
    const other = buttons.find((button) => button.getAttribute('aria-checked') === 'false') as HTMLElement;
    expect(other).not.toBeChecked();
    fireEvent.click(other);
    expect(other).toBeChecked();
    expect(chosen).not.toBeChecked();
  });

  it('opens on the first field of the form, not on the Close button (QA3 R15)', async () => {
    stubFetch({ ...CSRF, ...rulesRoutes() });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    // the dialog moves the focus on the next animation frame (failed once on the Ubuntu runner, run 46758254431, when read at once): wait for it
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    expect(document.activeElement).not.toBe(within(dialog).getByRole('button', { name: 'Close dialog' }));
  });

  it('the confirm line follows the choices; the button needs no reason', async () => {
    stubFetch({ ...CSRF, ...rulesRoutes() });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('group', { name: 'Allow rm once in 3 sessions' });
    fireEvent.click(within(dialog).getByRole('radio', { name: '30 min' }));
    expect(within(dialog).getByRole('group', { name: 'Allow rm for 30 min in 3 sessions' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled();
    expect(within(dialog).getByLabelText(/Reason/)).not.toBeRequired();
  });

  // User feedback 2026-12-06: every button gives feedback. Add bypass is busy (aria-busy) while the PIN and the plugin answer.
  it('the Add bypass button is busy while the request runs', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const answer: BatchGrantResult[] = [granted(shopA, 'c0ffee01'), granted(shopB, 'c0ffee02'), granted(api, 'c0ffee03')];
    stubFetch({
      ...CSRF,
      ...rulesRoutes(),
      [ADD]: async () => {
        await gate;
        return { body: { ok: true, requestId: 'r', categories: ['rm'], mode: 'once', replayed: false, results: answer, counts: { granted: 3, refused: 0, failed: 0, 'not-attempted': 0 } } };
      },
    });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await fillAndSubmit(dialog);
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /Add bypass/ })).toHaveAttribute('aria-busy', 'true'));
    release();
    await screen.findByText('3 bypasses granted');
  });

  it('sends one request with the full session ids, then lists granted, refused (with the reason) and not attempted per session', async () => {
    const answer: BatchGrantResult[] = [
      granted(shopA, 'c0ffee01'),
      { sessionId: shopB.sessionId, name: shopB.displayName, category: 'rm', status: 'refused', code: 'not-bypassable', text: "'rm' cannot be bypassed: it is hardcoded in the plugin" },
      { sessionId: api.sessionId, name: api.displayName, category: 'rm', status: 'not-attempted', code: 'pin-expired', text: 'Not attempted: the PIN access token expired. Enter the PIN again and retry the remaining sessions.' },
    ];
    const { calls } = stubFetch({ ...CSRF, ...rulesRoutes(), [ADD]: { body: { ok: true, requestId: 'r', categories: ['rm'], mode: 'once', replayed: false, results: answer, counts: { granted: 1, refused: 1, failed: 0, 'not-attempted': 1 } } } });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await fillAndSubmit(dialog);
    const summary = await screen.findByText('1 bypass granted, 1 refused, 1 not attempted');
    expect(summary).toBeInTheDocument();
    const body = post(calls, '/guardrails/batch/grants')?.body as { requestId: string; categories: string[]; mode: string; rationale: string; sessions: string[] };
    expect(body).toMatchObject({ categories: ['rm'], mode: 'once', rationale: 'clean the build folders', sessions: [shopA.sessionId, shopB.sessionId, api.sessionId] });
    expect(body.requestId).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
    // One line per session that went wrong, failures first, each with its status once and its reason; the granted one is not repeated there.
    const list = screen.getByRole('list', { name: 'Results' });
    const lines = within(list).getAllByRole('listitem');
    expect(lines.map((item) => item.getAttribute('data-result-status'))).toEqual(['refused', 'not-attempted']);
    expect(lines.map((item) => item.textContent)).toEqual(["shop-helper (rm): Refused: 'rm' cannot be bypassed: it is hardcoded in the plugin", 'api-owner (rm): Not attempted: the PIN access token expired. Enter the PIN again and retry the remaining sessions.']);
    expect(within(list).queryByText(/Granted/)).toBeNull();
    // The granted sessions are behind a collapsed list.
    expect(screen.queryByRole('list', { name: 'Granted sessions' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Granted sessions \(1\)/ }));
    expect(within(screen.getByRole('list', { name: 'Granted sessions' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['shop-owner: rm']);
  });

  it('when everything is granted: one summary line and no row per session until the details are opened', async () => {
    const answer: BatchGrantResult[] = [granted(shopA, 'c0ffee01'), granted(shopB, 'c0ffee02'), granted(api, 'c0ffee03')];
    stubFetch({ ...CSRF, ...rulesRoutes(), [ADD]: { body: { ok: true, requestId: 'r', categories: ['rm'], mode: 'once', replayed: false, results: answer, counts: { granted: 3, refused: 0, failed: 0, 'not-attempted': 0 } } } });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await fillAndSubmit(dialog);
    expect(await screen.findByText('3 bypasses granted')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Results' })).toBeNull();
    expect(screen.queryByText(/shop-helper/)).toBeNull();
    expect(screen.queryByText('Granted rm (once)')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Granted sessions \(3\)/ }));
    expect(within(screen.getByRole('list', { name: 'Granted sessions' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['shop-owner: rm', 'shop-helper: rm', 'api-owner: rm']);
  });

  it('several categories: none is chosen by default, the list is alphabetical and typing filters it, the button says to choose', async () => {
    stubFetch({ ...CSRF, [RULES(shopA.sessionId)]: { body: rulesOf(shopA.sessionId, '/w/shop', [rule('rm'), rule('Kill'), rule('git-push'), rule('ssh-config', { bypassable: false, hardcoded: true })]) } });
    render(<BatchAddBypassDialog rows={[shopA, shopB]} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    const combobox = await within(dialog).findByRole('combobox', { name: /category/i });
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled());
    expect(combobox).toHaveValue('');
    expect(within(dialog).queryByRole('group', { name: /^Allow / })).toBeNull();
    fireEvent.focus(combobox);
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['git-push: denied (default)', 'Kill: denied (default)', 'rm: denied (default)']);
    fireEvent.change(combobox, { target: { value: 'ki' } });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Kill: denied (default)']);
    fireEvent.click(screen.getByRole('option', { name: 'Kill: denied (default)' }));
    expect(await within(dialog).findByRole('group', { name: 'Allow Kill once in 2 sessions' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled();
  });

  it('each category name shows ONCE in the form (its chip) and ONCE in the sentence that is confirmed: no tag list, no coverage line, no count line, no hint when no folder differs', async () => {
    stubFetch({ ...CSRF, [RULES(shopA.sessionId)]: { body: rulesOf(shopA.sessionId, '/w/shop', [rule('git-commit-push'), rule('rm'), rule('kill'), rule('alpha')]) } });
    render(<BatchAddBypassDialog rows={[shopA, shopB]} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('combobox', { name: /category/i });
    for (const name of ['git-commit-push', 'rm', 'kill']) {
      fireEvent.click(within(dialog).getByRole('button', { name }));
    }
    const sentence = await within(dialog).findByRole('group', { name: 'Allow git-commit-push, rm, kill once in 2 sessions' });
    expect(sentence).toBeInTheDocument();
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
    expect(within(dialog).queryByText(/not listed/)).toBeNull();
    expect(within(dialog).queryByText('Most used')).toBeNull();
  });

  it('SEVERAL categories: one request holds them all (one PIN), the sentence lists them, the results say the category of each problem, the copy has one line per pair', async () => {
    const answer: BatchGrantResult[] = [
      granted(shopA, 'c0ffee01', 'rm'),
      granted(shopA, 'c0ffee02', 'git-push'),
      granted(shopB, 'c0ffee03', 'rm'),
      { sessionId: shopB.sessionId, name: shopB.displayName, category: 'git-push', status: 'refused', code: 'not-bypassable', text: "'git-push' cannot be bypassed here. Change the rules." },
    ];
    const { calls } = stubFetch({
      ...CSRF,
      [RULES(shopA.sessionId)]: { body: rulesOf(shopA.sessionId, '/w/shop', [rule('rm'), rule('git-push'), rule('kill')]) },
      [ADD]: { body: { ok: true, requestId: 'r', categories: ['rm', 'git-push'], mode: 'once', replayed: false, results: answer, counts: { granted: 3, refused: 1, failed: 0, 'not-attempted': 0 } } },
    });
    render(<BatchAddBypassDialog rows={[shopA, shopB]} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('combobox', { name: /category/i });
    fireEvent.click(within(dialog).getByRole('button', { name: 'rm' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'kill' }));
    // kill is a quick chip: pressing it again removes it.
    fireEvent.click(within(dialog).getByRole('button', { name: 'kill' }));
    const combobox = within(dialog).getByRole('combobox', { name: /category/i });
    fireEvent.change(combobox, { target: { value: 'git' } });
    fireEvent.click(await screen.findByRole('option', { name: /^git-push:/ }));
    expect(await within(dialog).findByRole('group', { name: 'Allow rm, git-push once in 2 sessions' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await screen.findByText('3 bypasses granted, 1 refused');
    expect(calls.filter((call) => call.method === 'POST' && call.path === '/guardrails/batch/grants')).toHaveLength(1);
    expect(post(calls, '/guardrails/batch/grants')?.body).toMatchObject({ categories: ['rm', 'git-push'], sessions: [shopA.sessionId, shopB.sessionId] });
    const lines = within(screen.getByRole('list', { name: 'Results' })).getAllByRole('listitem');
    expect(lines.map((item) => item.textContent)).toEqual(["shop-helper (git-push): Refused: 'git-push' cannot be bypassed here. Change the rules."]);
    fireEvent.click(screen.getByRole('button', { name: /Granted sessions \(2\)/ }));
    expect(within(screen.getByRole('list', { name: 'Granted sessions' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['shop-owner: rm, git-push', 'shop-helper: rm']);
  });

  it('the button is off with the numbers when sessions x categories is above 60 (11 sessions x 6 categories)', async () => {
    const eleven = Array.from({ length: 11 }, (_, index) => row({ displayName: `agent-${index}`, cwd: '/w/shop' }));
    const names = ['rm', 'kill', 'git-push', 'zip', 'tar', 'curl'];
    stubFetch({ ...CSRF, [RULES(eleven[0]?.sessionId ?? '')]: { body: rulesOf('x', '/w/shop', names.map((name) => rule(name))) } });
    render(<BatchAddBypassDialog rows={eleven} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('combobox', { name: /category/i });
    for (const name of ['zip', 'tar', 'curl']) {
      fireEvent.change(within(dialog).getByRole('combobox', { name: /category/i }), { target: { value: name } });
      fireEvent.click(await screen.findByRole('option', { name: new RegExp(`^${name}:`) }));
    }
    for (const name of ['rm', 'kill']) {
      fireEvent.click(within(dialog).getByRole('button', { name }));
    }
    // 5 categories x 11 sessions = 55: allowed.
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled());
    fireEvent.change(within(dialog).getByRole('combobox', { name: /category/i }), { target: { value: 'git-push' } });
    fireEvent.click(await screen.findByRole('option', { name: /^git-push:/ }));
    expect((await within(dialog).findAllByText('A batch grants at most 60 bypasses (sessions x categories), now 11 x 6 = 66: untick sessions or remove categories.')).length).toBeGreaterThan(0);
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove curl' }));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled());
  });

  it('Retry sends ONE request per category with only its sessions (a granted pair is never asked again), each with a new requestId', async () => {
    const notAttempted = (target: typeof shopA, category: string): BatchGrantResult => ({ sessionId: target.sessionId, name: target.displayName, category, status: 'not-attempted', code: 'pin-expired', text: 'Not attempted: expired. Enter the PIN again and retry the remaining bypasses.' });
    const first: BatchGrantResult[] = [granted(shopA, 'c0ffee01', 'rm'), notAttempted(shopA, 'git-push'), notAttempted(shopB, 'rm'), notAttempted(shopB, 'git-push')];
    let count = 0;
    const { calls } = stubFetch({
      ...CSRF,
      [RULES(shopA.sessionId)]: { body: rulesOf(shopA.sessionId, '/w/shop', [rule('rm'), rule('git-push')]) },
      [ADD]: (call) => {
        count += 1;
        const sent = call.body as { sessions: string[]; categories: string[] };
        const results = count === 1 ? first : sent.sessions.flatMap((id) => sent.categories.map((category) => granted(id === shopA.sessionId ? shopA : shopB, `c0ffee${count}${id.slice(-1)}`, category)));
        return { body: { ok: true, requestId: 'r', categories: sent.categories, mode: 'once', replayed: false, results, counts: { granted: results.length, refused: 0, failed: 0, 'not-attempted': 0 } } };
      },
    });
    render(<BatchAddBypassDialog rows={[shopA, shopB]} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('combobox', { name: /category/i });
    fireEvent.click(within(dialog).getByRole('button', { name: 'rm' }));
    fireEvent.change(within(dialog).getByRole('combobox', { name: /category/i }), { target: { value: 'git' } });
    fireEvent.click(await screen.findByRole('option', { name: /^git-push:/ }));
    await within(dialog).findByRole('group', { name: 'Allow rm, git-push once in 2 sessions' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await screen.findByText('1 bypass granted, 3 not attempted');
    fireEvent.click(screen.getByRole('button', { name: 'Retry the 3 not attempted' }));
    await screen.findByText('4 bypasses granted');
    const posts = calls.filter((call) => call.method === 'POST' && call.path === '/guardrails/batch/grants').map((call) => call.body as { requestId: string; sessions: string[]; categories: string[] });
    expect(posts.map((post) => [post.categories, post.sessions])).toEqual([
      [['rm', 'git-push'], [shopA.sessionId, shopB.sessionId]],
      [['git-push'], [shopA.sessionId, shopB.sessionId]],
      [['rm'], [shopB.sessionId]],
    ]);
    expect(new Set(posts.map((post) => post.requestId)).size).toBe(3);
    expect(screen.queryByRole('button', { name: /Retry the/ })).toBeNull();
  });

  it('Retry the rest sends only the not-attempted sessions with a NEW requestId, once per click, and merges the answer; nothing retries by itself', async () => {
    const first: BatchGrantResult[] = [
      granted(shopA, 'c0ffee01'),
      { sessionId: shopB.sessionId, name: shopB.displayName, category: 'rm', status: 'not-attempted', code: 'pin-expired', text: 'Not attempted: expired. Enter the PIN again and retry the remaining sessions.' },
      { sessionId: api.sessionId, name: api.displayName, category: 'rm', status: 'not-attempted', code: 'pin-expired', text: 'Not attempted: expired. Enter the PIN again and retry the remaining sessions.' },
    ];
    let count = 0;
    const { calls } = stubFetch({
      ...CSRF,
      ...rulesRoutes(),
      [ADD]: (call) => {
        count += 1;
        const sent = (call.body as { sessions: string[] }).sessions;
        const results = count === 1 ? first : sent.map((id) => granted(id === shopB.sessionId ? shopB : api, `c0ffee0${count}`));
        return { body: { ok: true, requestId: 'r', categories: ['rm'], mode: 'once', replayed: false, results, counts: { granted: results.length, refused: 0, failed: 0, 'not-attempted': 0 } } };
      },
    });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await fillAndSubmit(dialog);
    await screen.findByText('1 bypass granted, 2 not attempted');
    // No automatic retry.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(calls.filter((call) => call.method === 'POST' && call.path === '/guardrails/batch/grants')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Retry the 2 not attempted' }));
    await screen.findByText('3 bypasses granted');
    const posts = calls.filter((call) => call.method === 'POST' && call.path === '/guardrails/batch/grants').map((call) => call.body as { requestId: string; sessions: string[]; rationale: string });
    expect(posts).toHaveLength(2);
    expect(posts[1]?.sessions).toEqual([shopB.sessionId, api.sessionId]);
    expect(posts[1]?.requestId).not.toBe(posts[0]?.requestId);
    expect(posts[1]?.rationale).toBe('clean the build folders');
    expect(screen.queryByRole('button', { name: /Retry the/ })).toBeNull();
  });

  it('a refusal of the whole request (no PIN, 409) is an alert, the dialog stays, the SAME requestId is used by the next click', async () => {
    let count = 0;
    const { calls } = stubFetch({
      ...CSRF,
      ...rulesRoutes(),
      [ADD]: () => {
        count += 1;
        return count === 1 ? { status: 409, body: { ok: false, error: { code: 'request-id-reused', message: 'The requestId was already used', hint: 'Send a new one.' } } } : { body: { ok: true, requestId: 'r', categories: ['rm'], mode: 'once', replayed: true, results: [granted(shopA, 'c0ffee01')], counts: { granted: 1, refused: 0, failed: 0, 'not-attempted': 0 } } };
      },
    });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await fillAndSubmit(dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('The requestId was already used. Send a new one.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add bypass' }));
    await screen.findByText('1 bypass granted');
    const ids = calls.filter((call) => call.method === 'POST' && call.path === '/guardrails/batch/grants').map((call) => (call.body as { requestId: string }).requestId);
    expect(ids[0]).toBe(ids[1]);
  });

  it('a page that did not wire addBatchBypass says how to wire it, and nothing is sent (the form stays)', async () => {
    const { calls } = stubFetch({ ...CSRF, ...rulesRoutes() });
    renderWithFeed(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await fillAndSubmit(dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/does not run \$actions\.addBatchBypass/);
    expect(post(calls, '/guardrails/batch/grants')).toBeUndefined();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeEnabled();
  });

  it('more than 20 sessions: the button is off and says to untick', async () => {
    const many = Array.from({ length: 21 }, (_, index) => row({ displayName: `agent-${index}`, cwd: '/w/shop' }));
    stubFetch({ ...CSRF, [RULES(many[0]?.sessionId ?? '')]: { body: rulesOf('x', '/w/shop', [rule('rm')]) } });
    render(<BatchAddBypassDialog rows={many} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    expect(await (await within(dialog).findAllByText(/at most 20 sessions.*untick 1/))[0]).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add bypass' })).toBeDisabled();
  });

  it('Escape closes it', async () => {
    const onClose = vi.fn();
    stubFetch({ ...CSRF, ...rulesRoutes() });
    render(<BatchAddBypassDialog rows={rows} onClose={onClose} />);
    await screen.findByRole('dialog');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

const cliGrant = (sessionId: string, id: string, category: string, over: Partial<CliGrantDto> = {}): CliGrantDto => ({ id, category, mode: 'ttl', sessionId, expiresAt: Date.now() + 600_000, remainingMs: 600_000, remainingText: '10 min', usesLeft: null, reason: 'x', origin: 'ui', ...over });
const grantsOf = (target: typeof shopA, grants: CliGrantDto[]): SessionGrantsDto => ({ ok: true, code: '', sessionId: target.sessionId, cwd: target.cwd, cwdNote: '', grants, errorText: '' });

function grantsRoutes(): Record<string, FakeAnswer> {
  return {
    [GRANTS(shopA.sessionId)]: { body: grantsOf(shopA, [cliGrant(shopA.sessionId, 'aaaaaaa1', 'rm'), cliGrant(shopA.sessionId, 'aaaaaaa2', 'git-push')]) },
    [GRANTS(shopB.sessionId)]: { body: grantsOf(shopB, [cliGrant(shopB.sessionId, 'bbbbbbb1', 'rm')]) },
    [GRANTS(api.sessionId)]: { body: grantsOf(api, []) },
  };
}

describe('BatchRemoveBypassDialog', () => {
  it('reads the bypasses of every selected session, then lists them grouped by category with counts, nothing ticked, the button off', async () => {
    const { calls } = stubFetch({ ...CSRF, ...grantsRoutes() });
    render(<BatchRemoveBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog', { name: 'Remove bypasses from 3 sessions' });
    await within(dialog).findByRole('group', { name: 'rm' });
    expect(calls.filter((call) => call.path.endsWith('/grants') && call.method === 'GET')).toHaveLength(3);
    const rm = within(dialog).getByRole('group', { name: 'rm' });
    expect(within(rm).getByText('2 bypasses')).toBeInTheDocument();
    expect(within(rm).getByText('shop-owner')).toBeInTheDocument();
    expect(within(rm).getByText('shop-helper')).toBeInTheDocument();
    expect(within(dialog).getByRole('group', { name: 'git-push' })).toBeInTheDocument();
    expect(within(dialog).getByText(/api-owner has no active bypass/)).toBeInTheDocument();
    for (const box of within(dialog).getAllByRole('checkbox')) {
      expect(box).not.toBeChecked();
    }
    expect(within(dialog).getByRole('button', { name: 'Remove bypasses' })).toBeDisabled();
  });

  it('a session whose list cannot be read is said with its reason, never shown as having no bypass', async () => {
    stubFetch({ ...CSRF, ...grantsRoutes(), [GRANTS(api.sessionId)]: { body: { ...grantsOf(api, []), ok: false, code: 'timeout', errorText: 'The plugin did not answer in 10 s.' } } });
    render(<BatchRemoveBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/api-owner.*The plugin did not answer in 10 s/);
  });
  // User feedback 2026-12-06: every button gives feedback. Remove is busy (aria-busy) while the PIN and the plugin answer.
  it('the Remove button is busy while the request runs', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    stubFetch({
      ...CSRF,
      ...grantsRoutes(),
      [REVOKE]: async () => {
        await gate;
        return { body: { ok: true, requestId: 'r', replayed: false, results: [], counts: { revoked: 0, refused: 0, failed: 0 } } };
      },
    });
    render(<BatchRemoveBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('group', { name: 'rm' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Select all rm bypasses' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove 2 bypasses' }));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /Remove 2 bypasses/ })).toHaveAttribute('aria-busy', 'true'));
    release();
  });


  it('ticking a category ticks its bypasses; the confirm line counts what is ticked; the request names session and grant ids', async () => {
    const answer: BatchRevokeResult[] = [
      { sessionId: shopA.sessionId, name: 'shop-owner', grantId: 'aaaaaaa1', category: 'rm', status: 'revoked', code: '', text: 'Revoked rm' },
      { sessionId: shopB.sessionId, name: 'shop-helper', grantId: 'bbbbbbb1', category: '', status: 'refused', code: 'grant-not-found', text: 'No active bypass bbbbbbb1 for session x. It may have been used up.' },
    ];
    const { calls } = stubFetch({ ...CSRF, ...grantsRoutes(), [REVOKE]: { body: { ok: true, requestId: 'r', replayed: false, results: answer, counts: { revoked: 1, refused: 1, failed: 0 } } } });
    render(<BatchRemoveBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('group', { name: 'rm' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Select all rm bypasses' }));
    expect(within(dialog).getByText('Remove 2 bypasses (rm 2) from 2 sessions')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove 2 bypasses' }));
    await screen.findByText('1 revoked, 1 refused');
    expect(post(calls, '/guardrails/batch/revoke')?.body).toMatchObject({
      items: [
        { sessionId: shopA.sessionId, grantId: 'aaaaaaa1' },
        { sessionId: shopB.sessionId, grantId: 'bbbbbbb1' },
      ],
    });
    const list = screen.getByRole('list', { name: 'Results' });
    expect(within(list).getAllByRole('listitem').map((item) => item.getAttribute('data-result-status'))).toEqual(['revoked', 'refused']);
    expect(within(list).getByText(/It may have been used up/)).toBeInTheDocument();
  });

  it('a removal the page did not run (another removal is still running) says so, and the dialog stays on its form', async () => {
    stubFetch({ ...CSRF, ...grantsRoutes() });
    actions = { removeBatchBypass: () => Promise.resolve(undefined) };
    render(<BatchRemoveBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('group', { name: 'rm' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Select all rm bypasses' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove 2 bypasses' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/The request was not sent: the same action is still running/);
    expect(within(dialog).getByRole('button', { name: 'Remove 2 bypasses' })).toBeEnabled();
  });

  it('one bypass can be unticked inside a ticked category', async () => {
    const { calls } = stubFetch({ ...CSRF, ...grantsRoutes(), [REVOKE]: { body: { ok: true, requestId: 'r', replayed: false, results: [], counts: { revoked: 0, refused: 0, failed: 0 } } } });
    render(<BatchRemoveBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('group', { name: 'rm' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Select all rm bypasses' }));
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Remove rm of shop-helper' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove 1 bypass' }));
    await waitFor(() => expect(post(calls, '/guardrails/batch/revoke')).toBeDefined());
    expect((post(calls, '/guardrails/batch/revoke')?.body as { items: unknown[] }).items).toEqual([{ sessionId: shopA.sessionId, grantId: 'aaaaaaa1' }]);
  });

  it('Add bypass: a stale token is asked again once by itself and the bypass is granted without any message', async () => {
    let tries = 0;
    const granted1 = [granted(shopA, 'c0ffee01'), granted(shopB, 'c0ffee02'), granted(api, 'c0ffee03')];
    stubFetch({
      ...CSRF,
      ...rulesRoutes(),
      [ADD]: () => {
        tries += 1;
        return tries === 1 ? STALE : { body: { ok: true, requestId: 'r', categories: ['rm'], mode: 'once', replayed: false, results: granted1, counts: { granted: 3, refused: 0, failed: 0, 'not-attempted': 0 } } };
      },
    });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await fillAndSubmit(dialog);
    await screen.findByText('3 bypasses granted');
    expect(tries).toBe(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Add bypass: a token that stays stale says it in plain words (no route, header or T-xx id) and the page offers Reload', async () => {
    stubFetch({ ...CSRF, ...rulesRoutes(), [ADD]: STALE });
    render(<BatchAddBypassDialog rows={rows} onClose={vi.fn()} />);
    const dialog = await screen.findByRole('dialog');
    await fillAndSubmit(dialog);
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(/Reload the page/);
    expect(alert.textContent).not.toMatch(/GET \/|csrf|X-Agent-Manager|T-\d\d|script/i);
  });

  it('a refusal of the whole request is an alert and the dialog stays; Escape closes', async () => {
    const onClose = vi.fn();
    stubFetch({ ...CSRF, ...grantsRoutes(), [REVOKE]: { status: 409, body: { ok: false, error: { code: 'duplicate-request', message: 'The request is still running', hint: 'Wait for its answer.' } } } });
    render(<BatchRemoveBypassDialog rows={rows} onClose={onClose} />);
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('group', { name: 'rm' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Select all rm bypasses' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove 2 bypasses' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('The request is still running. Wait for its answer.');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
