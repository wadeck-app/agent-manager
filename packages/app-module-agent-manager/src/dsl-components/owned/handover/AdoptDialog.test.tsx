import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DetailHeader } from '#dsl-components/detail/header/DetailHeader.js';
import { ADOPT_POLL_MS } from '#dsl-components/logic/forms/adoptExternal.js';
import { ownedDto, ownedRow, row } from '#commons/situations/sessions.js';
import type { AdoptCheckDto, AdoptReadinessDto } from '#dsl-components/shared.js';
import { AdoptProvider } from './AdoptProvider.js';
import { DaemonStateProvider } from '../DaemonState.js';
import { NotListedAdopt } from './NotListedAdopt.js';
import { renderWithActions as render, stubFetch } from '../testActions.js';
import { render as renderBare } from '#dsl-components/detail/permissions/renderWithFeed.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * The dialog once its opening focus is done. The dsl-ui Dialog moves the focus on the next animation frame (Dialog.js: requestAnimationFrame -> focusInitialIn, which
 * takes the button marked autoFocus): characters typed before that frame go to the field and then the focus leaves it, so a short confirmation arrives incomplete and the
 * danger button stays off (Ubuntu and macOS CI, runs 47502143608 and 47502781781; a person cannot type within one frame, a test can).
 */
async function openedDialog(name: string): Promise<HTMLElement> {
  const dialog = await screen.findByRole('dialog', { name });
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  return dialog;
}

const ID = '22222222-2222-4222-8222-222222222222';
const CHECK = `GET /owned/${ID}/adopt-check`;
const ADOPT = `POST /owned/${ID}/adopt`;
const FREE: AdoptReadinessDto = { state: 'free', reasons: [] };
const BUSY: AdoptReadinessDto = { state: 'busy', reasons: ['Tool Bash `node wait.mjs` is running: its process may keep running unseen after the stop'] };

const checkOf = (over: Partial<AdoptCheckDto>): AdoptCheckDto => ({ id: ID, state: 'hc', pid: 5001, terminal: 't7', cwd: '/work/shop', model: 'haiku', permissionMode: 'plan', message: 'm', ...over });
const checkAnswer = (over: Partial<AdoptCheckDto>) => ({ body: { ok: true, check: checkOf(over) } });
const adopted = (notes: string[] = [], from: 'hc' | 'other-terminal' | 'ended' = 'hc') => ({ body: { ok: true, session: ownedDto({ id: ID, hostKind: 'stream-json', state: 'idle' }), from, forced: false, readiness: FREE, notes } });

function header(session: ReturnType<typeof row>, onAdopted = vi.fn(), down = false) {
  render(
    <DaemonStateProvider down={down}>
      <AdoptProvider onAdopted={onAdopted}>
        <DetailHeader session={session} now={2_000_000} busy={false} onBack={() => undefined} onTogglePin={() => undefined} onMarkSeen={() => undefined} onOwnedChange={() => undefined} onForgotten={() => undefined} onForked={() => undefined} onOpenSource={() => undefined} />
      </AdoptProvider>
    </DaemonStateProvider>,
  );
  return { onAdopted };
}

const adoptButton = (): HTMLElement => screen.getByRole('button', { name: 'Adopt into Web' });

describe('the Adopt button of the header', () => {
  it('is offered for a live discovered session, not for an owned one nor a dead one', () => {
    stubFetch({});
    const first = render(<AdoptProvider onAdopted={vi.fn()}><DetailHeader session={row({ sessionId: ID, alive: true })} now={2_000_000} busy={false} onBack={() => undefined} onTogglePin={() => undefined} onMarkSeen={() => undefined} onOwnedChange={() => undefined} onForgotten={() => undefined} onForked={() => undefined} onOpenSource={() => undefined} /></AdoptProvider>);
    expect(screen.getByRole('button', { name: 'Adopt into Web' })).toBeInTheDocument();
    first.unmount();
    for (const session of [ownedRow({ sessionId: ID }), row({ sessionId: ID, alive: false })]) {
      const view = render(<AdoptProvider onAdopted={vi.fn()}><DetailHeader session={session} now={2_000_000} busy={false} onBack={() => undefined} onTogglePin={() => undefined} onMarkSeen={() => undefined} onOwnedChange={() => undefined} onForgotten={() => undefined} onForked={() => undefined} onOpenSource={() => undefined} /></AdoptProvider>);
      expect(screen.queryByRole('button', { name: 'Adopt into Web' })).toBeNull();
      view.unmount();
    }
  });

  it('is off while the daemon is down (the tooltip says how to start it)', async () => {
    stubFetch({});
    header(row({ sessionId: ID, alive: true }), vi.fn(), true);
    expect(adoptButton()).toBeDisabled();
  });
});

describe('adopting a session that runs in a herdr-core terminal', () => {
  it('a click only looks (GET); confirming sends force false, then says what was done and the notes, and tells the page', async () => {
    const { calls } = stubFetch({ [CHECK]: checkAnswer({}), [ADOPT]: adopted(['the finished terminal t7 was left in herdr-core: remove it with hc rm t7']) });
    const { onAdopted } = header(row({ sessionId: ID, alive: true, adoptReadiness: FREE }));
    await userEvent.click(adoptButton());
    const dialog = await screen.findByRole('dialog', { name: 'Adopt this session into Web?' });
    expect(await within(dialog).findByText(/herdr-core terminal t7 \(pid 5001\)/)).toBeInTheDocument();
    expect(within(dialog).getByText(/\/work\/shop with the model haiku and the permission mode plan/)).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Adopt' }));
    const done = await screen.findByRole('dialog', { name: 'Session adopted' });
    expect(within(done).getByText(/same session id, same conversation/)).toBeInTheDocument();
    expect(within(done).getByText(/hc rm t7/)).toBeInTheDocument();
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ id: ID, force: false }]);
    expect(onAdopted).toHaveBeenCalledWith(expect.objectContaining({ id: ID, hostKind: 'stream-json' }));
    await userEvent.click(within(done).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the row says something runs: the reasons are listed, the button reads "Adopt anyway" and only it sends force', async () => {
    const { calls } = stubFetch({ [CHECK]: checkAnswer({}), [ADOPT]: adopted() });
    header(row({ sessionId: ID, alive: true, adoptReadiness: BUSY }));
    await userEvent.click(adoptButton());
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/node wait\.mjs" is running/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Adopt anyway' }));
    await screen.findByRole('dialog', { name: 'Session adopted' });
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ id: ID, force: true }]);
  });

  it('the daemon finds something the row did not show (switch-not-ready): its words replace the hint, nothing is forced until the user confirms again', async () => {
    let attempt = 0;
    const { calls } = stubFetch({
      [CHECK]: checkAnswer({}),
      [ADOPT]: () => {
        attempt += 1;
        return attempt === 1 ? { status: 409, body: { ok: false, error: { code: 'switch-not-ready', message: 'the session is not free to be adopted: A turn is running', hint: 'confirm and adopt again with force: true' } } } : adopted();
      },
    });
    header(row({ sessionId: ID, alive: true, adoptReadiness: FREE }));
    await userEvent.click(adoptButton());
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Adopt' }));
    expect(await within(dialog).findByText(/A turn is running/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Adopt anyway' }));
    await screen.findByRole('dialog', { name: 'Session adopted' });
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ id: ID, force: false }, { id: ID, force: true }]);
  });

  it('a failure stays in the dialog with the daemon text and its fix (never silent), and the dialog can be retried', async () => {
    stubFetch({ [CHECK]: checkAnswer({}), [ADOPT]: { status: 422, body: { ok: false, error: { code: 'adopt-target-failed', message: 'The session was stopped in its terminal but could not be resumed as a Web session', hint: 'Resume it by hand: cd "/work/shop" and run: claude --resume 2222' } } } });
    header(row({ sessionId: ID, alive: true, adoptReadiness: FREE }));
    await userEvent.click(adoptButton());
    await userEvent.click(await screen.findByRole('button', { name: 'Adopt' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('could not be resumed as a Web session');
    expect(alert).toHaveTextContent('claude --resume 2222');
    expect(screen.getByRole('button', { name: 'Adopt' })).toBeEnabled();
  });
});

describe('adopting a session that runs in another terminal', () => {
  it('says how to exit it, never offers a kill, waits, and enables Adopt when the daemon sees the process gone; adopting then sends no force', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let state: AdoptCheckDto['state'] = 'other-terminal';
    const { calls } = stubFetch({ [CHECK]: () => checkAnswer({ state, ...(state === 'ended' ? { pid: undefined, terminal: undefined } : { terminal: undefined }) }), [ADOPT]: adopted([], 'ended') });
    header(row({ sessionId: ID, alive: true, adoptReadiness: FREE }));
    await userEvent.click(adoptButton());
    const dialog = await screen.findByRole('dialog', { name: 'Exit the session first' });
    expect(within(dialog).getByText(/never ends a process it does not own/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Ctrl\+C twice/)).toBeInTheDocument();
    expect(within(dialog).getByText('Waiting for the process to exit...')).toBeInTheDocument();
    const confirm = within(dialog).getByRole('button', { name: 'Waiting for the process to exit' });
    expect(confirm).toBeDisabled();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);

    state = 'ended';
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ADOPT_POLL_MS + 100);
    });
    const ready = await screen.findByRole('dialog', { name: 'Adopt this session into Web?' });
    expect(within(ready).getByText(/Its process has ended/)).toBeInTheDocument();
    await userEvent.click(within(ready).getByRole('button', { name: 'Adopt' }));
    await screen.findByRole('dialog', { name: 'Session adopted' });
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ id: ID, force: false }]);
  });

  it('the polling stops when the dialog is closed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { calls } = stubFetch({ [CHECK]: checkAnswer({ state: 'other-terminal', terminal: undefined }) });
    header(row({ sessionId: ID, alive: true }));
    await userEvent.click(adoptButton());
    const dialog = await screen.findByRole('dialog', { name: 'Exit the session first' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    const before = calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ADOPT_POLL_MS * 3);
    });
    expect(calls.length).toBe(before);
  });
});

describe('refusals are visible and actionable', () => {
  it('a session that cannot be adopted (no transcript) shows the reason and the fix, and has no confirm button', async () => {
    stubFetch({ [CHECK]: checkAnswer({ state: 'ended', blocked: { code: 'adopt-no-conversation', reason: 'the session has no transcript (not found)', fix: 'send a message first' } }) });
    header(row({ sessionId: ID, alive: true }));
    await userEvent.click(adoptButton());
    const dialog = await screen.findByRole('dialog', { name: 'This session cannot be adopted' });
    expect(within(dialog).getByText(/has no transcript/)).toBeInTheDocument();
    expect(within(dialog).getByText('Send a message first')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Adopt' })).toBeNull();
  });

  it('a look that fails (daemon down) says why, with its fix, and keeps asking', async () => {
    stubFetch({ [CHECK]: { body: { ok: false, error: { code: 'daemon-not-running', message: 'The agent-manager daemon is not running', hint: 'agent-manager start --detach' } } } });
    header(row({ sessionId: ID, alive: true }));
    await userEvent.click(adoptButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('daemon is not running');
    expect(alert).toHaveTextContent('agent-manager start --detach');
  });
});

describe('a session that left the list', () => {
  it('the "not in the list" page offers Adopt: the dialog adopts an ended session by id', async () => {
    const { calls } = stubFetch({ [CHECK]: checkAnswer({ state: 'ended', pid: undefined, terminal: undefined }), [ADOPT]: adopted([], 'ended') });
    const onAdopted = vi.fn();
    render(
      <AdoptProvider onAdopted={onAdopted}>
        <NotListedAdopt sessionId={ID} />
      </AdoptProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Adopt into Web' }));
    const dialog = await screen.findByRole('dialog', { name: 'Adopt this session into Web?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Adopt' }));
    await waitFor(() => expect(onAdopted).toHaveBeenCalled());
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ id: ID, force: false }]);
  });
});

describe('stopping a process in another terminal (slice B)', () => {
  const KILL_PATH = `POST /owned/${ID}/adopt-kill`;
  const SHORT = ID.slice(0, 8);
  const KILL_OK: AdoptCheckDto['kill'] = { available: true, processName: 'claude', startedAt: '2026-11-15T14:13:27.326Z', confirmWith: [SHORT, '5001'] };
  const other = (kill: AdoptCheckDto['kill'] | undefined) => checkAnswer({ state: 'other-terminal', terminal: undefined, ...(kill === undefined ? {} : { kill }) });
  const stopButton = (dialog: HTMLElement): HTMLElement => within(dialog).getByRole('button', { name: /^Stop this process and adopt/ });

  it('the danger section says what is ended and what is lost, the button stays off until the short id or the pid is typed, then one POST carries the typed words', async () => {
    const { calls } = stubFetch({ [CHECK]: other(KILL_OK), [KILL_PATH]: adopted(['the process 5001 was ended by pid with its children'], 'other-terminal') });
    const { onAdopted } = header(row({ sessionId: ID, alive: true }));
    await userEvent.click(adoptButton());
    const dialog = await openedDialog('Exit the session first');
    const section = dialog.querySelector('[data-adopt-stop]') as HTMLElement;
    expect(section).not.toBeNull();
    expect(within(section).getByText(/Or end the process from here \(danger\)/)).toBeInTheDocument();
    expect(within(section).getByText(/the claude process \(pid 5001 started 2026-11-15T14:13:27\.326Z\) and every process it started/)).toBeInTheDocument();
    expect(within(section).getByText(/cut half-way or keep running unseen/)).toBeInTheDocument();
    expect(stopButton(dialog)).toBeDisabled();
    const field = within(section).getByLabelText(`Type ${SHORT} or 5001 to confirm`);
    await userEvent.type(field, 'yes');
    expect(stopButton(dialog)).toBeDisabled();
    await userEvent.clear(field);
    await userEvent.type(field, ` ${SHORT.toUpperCase()} `);
    expect(stopButton(dialog)).toBeEnabled();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    await userEvent.click(stopButton(dialog));
    const done = await screen.findByRole('dialog', { name: 'Session adopted' });
    expect(within(done).getByText(/ran it in another terminal was ended by pid/)).toBeInTheDocument();
    expect(within(done).getByText(/ended by pid with its children/)).toBeInTheDocument();
    expect(calls.filter((call) => call.method === 'POST')).toMatchObject([{ path: `/owned/${ID}/adopt-kill`, body: { confirm: SHORT.toUpperCase(), force: false } }]);
    expect(onAdopted).toHaveBeenCalled();
  });

  it('the pid works as well', async () => {
    const { calls } = stubFetch({ [CHECK]: other(KILL_OK), [KILL_PATH]: adopted([], 'other-terminal') });
    header(row({ sessionId: ID, alive: true }));
    await userEvent.click(adoptButton());
    const dialog = await openedDialog('Exit the session first');
    await userEvent.type(within(dialog).getByLabelText(`Type ${SHORT} or 5001 to confirm`), '5001');
    expect(stopButton(dialog)).toBeEnabled();
    await userEvent.click(stopButton(dialog));
    await screen.findByRole('dialog', { name: 'Session adopted' });
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ id: ID, confirm: '5001', force: false }]);
  });

  it('an identity that is not proved (pid reused, no start time): no field, the reason in words, the danger button off', async () => {
    stubFetch({ [CHECK]: other({ available: false, reason: 'the pid 5001 is now Docker Desktop started 2026-11-15T11:41:33.942Z, not the process that wrote the registry file: the pid was reused', confirmWith: [SHORT, '5001'] }) });
    header(row({ sessionId: ID, alive: true }));
    await userEvent.click(adoptButton());
    const dialog = await openedDialog('Exit the session first');
    expect(await within(dialog).findByText(/is not offered: the pid 5001 is now Docker Desktop/)).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/to confirm/)).toBeNull();
    expect(stopButton(dialog)).toBeDisabled();
    expect(within(dialog).getByText(/Ctrl\+C twice/)).toBeInTheDocument();
  });

  it('a daemon that does not report the identity says so and how to fix it (never a silent missing button)', async () => {
    stubFetch({ [CHECK]: other(undefined) });
    header(row({ sessionId: ID, alive: true }));
    await userEvent.click(adoptButton());
    const dialog = await openedDialog('Exit the session first');
    expect(await within(dialog).findByText(/did not report whether this process can be identified: update agent-manager/)).toBeInTheDocument();
    expect(stopButton(dialog)).toBeDisabled();
  });

  it('the daemon finds something running (switch-not-ready): its words, then a second confirmation sends force', async () => {
    let attempt = 0;
    const { calls } = stubFetch({
      [CHECK]: other(KILL_OK),
      [KILL_PATH]: () => {
        attempt += 1;
        return attempt === 1 ? { status: 409, body: { ok: false, error: { code: 'switch-not-ready', message: 'the session is not free to be adopted: A turn is running', hint: 'confirm and adopt again with force: true' } } } : adopted([], 'other-terminal');
      },
    });
    header(row({ sessionId: ID, alive: true }));
    await userEvent.click(adoptButton());
    const dialog = await openedDialog('Exit the session first');
    await userEvent.type(within(dialog).getByLabelText(`Type ${SHORT} or 5001 to confirm`), SHORT);
    await userEvent.click(stopButton(dialog));
    expect(await within(dialog).findByText(/A turn is running/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stop this process and adopt anyway' }));
    await screen.findByRole('dialog', { name: 'Session adopted' });
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ id: ID, confirm: SHORT, force: false }, { id: ID, confirm: SHORT, force: true }]);
  });

  it('a refusal of the daemon (identity proof failed) stays in the dialog with its text and fix', async () => {
    stubFetch({ [CHECK]: other(KILL_OK), [KILL_PATH]: { status: 409, body: { ok: false, error: { code: 'adopt-kill-refused', message: 'The process 5001 is not ended: the pid 5001 is now node', hint: 'Exit the session yourself in its terminal (Ctrl+C twice), then adopt; nothing was ended' } } } });
    header(row({ sessionId: ID, alive: true }));
    await userEvent.click(adoptButton());
    const dialog = await openedDialog('Exit the session first');
    await userEvent.type(within(dialog).getByLabelText(`Type ${SHORT} or 5001 to confirm`), SHORT);
    await userEvent.click(stopButton(dialog));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('the pid 5001 is now node');
    expect(alert).toHaveTextContent('nothing was ended');
  });

  it('no danger section for a session in a herdr-core terminal or one that has ended', async () => {
    stubFetch({ [CHECK]: checkAnswer({}) });
    header(row({ sessionId: ID, alive: true, adoptReadiness: FREE }));
    await userEvent.click(adoptButton());
    const dialog = await screen.findByRole('dialog', { name: 'Adopt this session into Web?' });
    expect(dialog.querySelector('[data-adopt-stop]')).toBeNull();
    expect(within(dialog).queryByRole('button', { name: /Stop this process/ })).toBeNull();
  });
});

describe('the adoption: the page actions adoptOwned and adoptKillOwned', () => {
  const session = () => row({ sessionId: ID, alive: true, adoptReadiness: FREE });
  const host = (onAdopted = vi.fn()) => (
    <AdoptProvider onAdopted={onAdopted}>
      <DetailHeader session={session()} now={2_000_000} busy={false} onBack={() => undefined} onTogglePin={() => undefined} onMarkSeen={() => undefined} onOwnedChange={() => undefined} onForgotten={() => undefined} onForked={() => undefined} onOpenSource={() => undefined} />
    </AdoptProvider>
  );

  it('a page that did not wire adoptOwned says how to wire it in the dialog, sends nothing, and the dialog can adopt again', async () => {
    const { calls } = stubFetch({ [CHECK]: checkAnswer({}) });
    renderBare(host());
    await userEvent.click(adoptButton());
    const dialog = await openedDialog('Adopt this session into Web?');
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Adopt' }));
    expect(await within(dialog).findByText(/does not run \$actions\.adoptOwned/)).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    expect(within(dialog).getByRole('button', { name: 'Adopt' })).toBeEnabled();
  });

  it('an action that sent nothing (another adoption is still running) is said in the dialog, which stays open and can adopt again', async () => {
    stubFetch({ [CHECK]: checkAnswer({}) });
    const adoptOwned = vi.fn().mockResolvedValue(undefined);
    const onAdopted = vi.fn();
    render(host(onAdopted), { actions: { adoptOwned } });
    await userEvent.click(adoptButton());
    const dialog = await openedDialog('Adopt this session into Web?');
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Adopt' }));
    expect(await within(dialog).findByText(/The request was not sent: the same action is still running/)).toBeInTheDocument();
    expect(onAdopted).not.toHaveBeenCalled();
    expect(adoptOwned).toHaveBeenCalledWith({ id: ID, force: false });
    expect(within(dialog).getByRole('button', { name: 'Adopt' })).toBeEnabled();
  });
});
