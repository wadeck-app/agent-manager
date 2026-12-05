import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DetailHeader } from '../detail/DetailHeader.js';
import { ADOPT_POLL_MS } from '../logic/adoptExternal.js';
import { ownedDto, ownedRow, row } from '../logic/fixtures.js';
import type { AdoptCheckDto, AdoptReadinessDto } from '../shared.js';
import { AdoptProvider } from './AdoptProvider.js';
import { DaemonStateProvider } from './DaemonState.js';
import { NotListedAdopt } from './NotListedAdopt.js';
import { stubFetch } from './testFetch.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ID = '22222222-2222-4222-8222-222222222222';
const CHECK = `GET /owned/${ID}/adopt-check`;
const ADOPT = `POST /owned/${ID}/adopt`;
const FREE: AdoptReadinessDto = { state: 'free', reasons: [] };
const BUSY: AdoptReadinessDto = { state: 'busy', reasons: ['Tool Bash `node wait.mjs` is running: its process may keep running unseen after the stop'] };

const checkOf = (over: Partial<AdoptCheckDto>): AdoptCheckDto => ({ id: ID, state: 'hc', pid: 5001, terminal: 't7', cwd: '/work/shop', model: 'haiku', permissionMode: 'plan', message: 'm', ...over });
const checkAnswer = (over: Partial<AdoptCheckDto>) => ({ body: { ok: true, check: checkOf(over) } });
const adopted = (notes: string[] = [], from: 'hc' | 'ended' = 'hc') => ({ body: { ok: true, session: ownedDto({ id: ID, hostKind: 'stream-json', state: 'idle' }), from, forced: false, readiness: FREE, notes } });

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
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ force: false }]);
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
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ force: true }]);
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
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ force: false }, { force: true }]);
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
    expect(dialog.querySelector("[data-adopt-waiting]")).not.toBeNull();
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
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ force: false }]);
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
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.body)).toEqual([{ force: false }]);
  });
});
