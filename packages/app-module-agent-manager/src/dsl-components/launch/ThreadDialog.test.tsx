import { screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownedDto, ownedRow, row } from '#commons/situations/sessions.js';
import { threadNameOf } from '../shared.js';
import { shortMessage } from '../logic/forms/threadForm.js';
import { renderWithActions as renderWithFeed, stubFetch } from '../owned/testActions.js';
import { DaemonStateProvider } from '../owned/DaemonState.js';
import { LiveThreadsProvider } from '../owned/bar/LiveThreads.js';
import { ThreadDialog } from './ThreadDialog.js';
import { render as renderBare } from '../detail/permissions/renderWithFeed.js';

// The page reads the model versions at mount (page source `models`): the stand-in does the same through the stubbed fetch.
const render = (ui: ReactElement) => renderWithFeed(ui, { load: ['models', 'owned'] });

afterEach(() => vi.unstubAllGlobals());

const SOURCE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const THREAD = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ANCHOR = '27bf9648-39df-453b-bd04-99816f5c1819';
const MESSAGE = 'why is the build red on the second run of the pipeline when nothing changed?';

function open(session: Parameters<typeof ThreadDialog>[0]['session']) {
  const onClose = vi.fn();
  const onStarted = vi.fn();
  render(<ThreadDialog session={session} anchor={{ uuid: ANCHOR, text: MESSAGE }} onClose={onClose} onStarted={onStarted} />);
  return { onClose, onStarted };
}

const startButton = (): HTMLElement => screen.getByRole('button', { name: 'Start thread' });

describe('Thread dialog: the daemon is not running', () => {
  it('disables Start thread, says why with the Start the daemon button, and never posts', () => {
    const { calls } = stubFetch({});
    render(
      <DaemonStateProvider down>
        <ThreadDialog session={row({ sessionId: SOURCE, displayName: 'shop' })} anchor={{ uuid: ANCHOR, text: MESSAGE }} onClose={vi.fn()} onStarted={vi.fn()} />
      </DaemonStateProvider>,
    );
    expect(startButton()).toBeDisabled();
    expect(screen.getByText(/daemon is not running/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start the daemon' })).toBeInTheDocument();
    // One compact line: no block with a title, an explanation and a big button.
    expect(screen.queryByText(/this page notices within 5 seconds/)).toBeNull();
    expect(calls.some((call) => call.path === '/owned/fork')).toBe(false);
  });
});

describe('Thread dialog', () => {
  it('has a plain title and one sentence, a name that defaults to the message, and the folder as a muted line (no long hints)', () => {
    stubFetch({});
    open(row({ sessionId: SOURCE, displayName: 'shop', cwd: '/work/shop' }));
    expect(screen.getByRole('dialog', { name: 'Start a side thread' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue(threadNameOf(MESSAGE));
    expect(screen.getByText('Starts a new Web session from this conversation up to this message.')).toBeInTheDocument();
    // The folder text is muted via dsl-ui Text tone prop
    expect(screen.getByText('Folder: /work/shop')).toBeInTheDocument();
    expect(screen.queryByText(/Not known for this session/)).toBeNull();
    expect(screen.queryByText(/same files/)).toBeNull();
  });

  it('quotes the message in a short preview (at most 140 characters, no inner scroll box); a long one gets Show full that gives the whole text', async () => {
    stubFetch({});
    const long = 'a long message about the build '.repeat(20);
    render(<ThreadDialog session={row({ sessionId: SOURCE })} anchor={{ uuid: ANCHOR, text: long }} onClose={vi.fn()} onStarted={vi.fn()} />);
    const quote = document.querySelector('[data-thread-quote]') as HTMLElement;
    expect(quote).toBeInTheDocument();
    expect(quote.textContent?.length).toBeLessThanOrEqual(143);
    // Show full button is present for long messages
    expect(screen.getByRole('button', { name: 'Show full' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show full' }));
    // After clicking Show full, the button changes to Show less
    expect(screen.getByRole('button', { name: 'Show less' })).toBeInTheDocument();
    expect(quote.textContent).toBe(long.trim());
  });

  it('a short message has no Show full toggle', () => {
    stubFetch({});
    open(row({ sessionId: SOURCE }));
    expect(screen.queryByRole('button', { name: 'Show full' })).toBeNull();
  });

  it('folds Model and Permission mode behind a summary: Claude Code default when the session does not tell, changed once the user picks', async () => {
    stubFetch({});
    open(row({ sessionId: SOURCE }));
    expect(screen.queryByLabelText('Model')).toBeNull();
    const summary = screen.getByRole('button', { name: 'Model and mode: Claude Code default' });
    await userEvent.click(summary);
    await userEvent.selectOptions(screen.getByLabelText('Model'), 'haiku');
    expect(screen.getByRole('button', { name: 'Model and mode: changed' })).toBeInTheDocument();
  });

  // User feedback 2026-12-06: every button gives feedback. Start thread is busy (aria-busy) while the daemon starts it.
  it('Start thread is busy while the request runs', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    stubFetch({
      'POST /owned/fork': async () => {
        await gate;
        return { body: { ok: true, session: ownedDto({ id: THREAD, forkedFrom: SOURCE, forkedAtMessage: ANCHOR }) } };
      },
    });
    const { onStarted } = open(row({ sessionId: SOURCE, displayName: 'shop' }));
    await userEvent.click(startButton());
    await waitFor(() => expect(screen.getByRole('button', { name: /Start thread/ })).toHaveAttribute('aria-busy', 'true'));
    release();
    await waitFor(() => expect(onStarted).toHaveBeenCalledTimes(1));
  });

  it('posts the anchor with the name; a discovered source leaves model and mode to Claude Code, and the thread is reported and its quote remembered', async () => {
    const { calls } = stubFetch({ 'POST /owned/fork': { body: { ok: true, session: ownedDto({ id: THREAD, forkedFrom: SOURCE, forkedAtMessage: ANCHOR }) } } });
    const { onStarted, onClose } = open(row({ sessionId: SOURCE, displayName: 'shop' }));
    await userEvent.click(startButton());
    await waitFor(() => expect(onStarted).toHaveBeenCalledTimes(1));
    expect(onStarted.mock.calls[0]?.[0]).toMatchObject({ id: THREAD, forkedAtMessage: ANCHOR });
    expect(onClose).toHaveBeenCalled();
    expect(calls.find((call) => call.path === '/owned/fork')?.body).toEqual({ sourceSessionId: SOURCE, atMessageId: ANCHOR, atMessageQuote: shortMessage(MESSAGE), name: threadNameOf(MESSAGE) });
  });

  it('an owned source gives its model and mode, shown as inherited and waited for before the button works; the body carries them', async () => {
    const { calls } = stubFetch({
      'GET /owned': { body: { ok: true, generatedAt: 'now', daemon: {}, sessions: [ownedDto({ id: SOURCE, model: 'haiku', permissionMode: 'plan' })] } },
      'POST /owned/fork': { body: { ok: true, session: ownedDto({ id: THREAD }) } },
    });
    open(ownedRow({ sessionId: SOURCE, displayName: 'x1' }));
    const summary = await screen.findByRole('button', { name: 'Model and mode: same as the session' });
    await userEvent.click(summary);
    expect(screen.getByLabelText('Model')).toHaveValue('haiku');
    expect(screen.getByLabelText('Permission mode')).toHaveValue('plan');
    await userEvent.click(startButton());
    await waitFor(() => expect(calls.some((call) => call.path === '/owned/fork')).toBe(true));
    expect(calls.find((call) => call.path === '/owned/fork')?.body).toMatchObject({ model: 'haiku', permissionMode: 'plan', atMessageId: ANCHOR });
  });

  it('keeps the dialog open and shows the cap refusal with its fix (a fourth live thread), never a silent close', async () => {
    stubFetch({ 'POST /owned/fork': { status: 409, body: { ok: false, error: { code: 'too-many-threads', message: '3 threads of the session are live', hint: 'stop one of its threads, then retry' } } } });
    const { onStarted, onClose } = open(row({ sessionId: SOURCE }));
    await userEvent.click(startButton());
    expect(await screen.findByText(/stop one of its threads, then retry/)).toBeInTheDocument();
    expect(onStarted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(startButton()).toBeEnabled();
  });

  it('shows the refusal of an unknown anchor with its fix', async () => {
    stubFetch({ 'POST /owned/fork': { status: 404, body: { ok: false, error: { code: 'fork-anchor-not-found', message: 'the message is not in the transcript', hint: 'reload the log and pick a shown message' } } } });
    open(row({ sessionId: SOURCE }));
    await userEvent.click(startButton());
    expect(await screen.findByText(/reload the log and pick a shown message/)).toBeInTheDocument();
  });

  it('refuses a name above the limit before sending anything', async () => {
    const { calls } = stubFetch({});
    open(row({ sessionId: SOURCE }));
    const name = screen.getByLabelText('Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'x'.repeat(70));
    expect(screen.getByRole('alert')).toHaveTextContent(/limit is 64/);
    expect(startButton()).toBeDisabled();
    expect(calls.some((call) => call.path === '/owned/fork')).toBe(false);
  });
});

describe('Thread dialog: the cap of live threads', () => {
  const withThreads = (count: number) =>
    render(
      <LiveThreadsProvider count={() => count}>
        <ThreadDialog session={row({ sessionId: SOURCE })} anchor={{ uuid: ANCHOR, text: MESSAGE }} onClose={vi.fn()} onStarted={vi.fn()} />
      </LiveThreadsProvider>,
    );

  it('says nothing with one thread in use, a small caption with two', () => {
    stubFetch({});
    const { unmount } = withThreads(1);
    expect(document.querySelector('[data-thread-limit]')).toBeNull();
    unmount();
    withThreads(2);
    expect(screen.getByText('2 of 3 threads in use')).toHaveAttribute('data-thread-limit', 'caption');
    expect(startButton()).toBeEnabled();
  });

  it('shows an error line and turns Start thread off at the cap, and never posts', async () => {
    const { calls } = stubFetch({});
    withThreads(3);
    expect(screen.getByRole('alert')).toHaveTextContent('Thread limit reached: 3 of 3 threads in use. Stop one of them to start another.');
    expect(startButton()).toBeDisabled();
    expect(calls.some((call) => call.path === '/owned/fork')).toBe(false);
  });
});

describe('Thread dialog: the page action forkOwned', () => {
  it('a page that did not wire it says how to wire it in the dialog, sends nothing, and Start thread can be pressed again', async () => {
    const { calls } = stubFetch({});
    renderBare(<ThreadDialog session={row({ sessionId: SOURCE, displayName: 'shop' })} anchor={{ uuid: ANCHOR, text: MESSAGE }} onClose={vi.fn()} onStarted={vi.fn()} />);
    await userEvent.click(startButton());
    expect(await screen.findByText(/does not run \$actions\.forkOwned/)).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    expect(startButton()).toBeEnabled();
  });

  it('an action that sent nothing (a fork is still running) is said in the dialog, which stays open', async () => {
    stubFetch({});
    const forkOwned = vi.fn().mockResolvedValue(undefined);
    const onStarted = vi.fn();
    renderWithFeed(<ThreadDialog session={row({ sessionId: SOURCE, displayName: 'shop' })} anchor={{ uuid: ANCHOR, text: MESSAGE }} onClose={vi.fn()} onStarted={onStarted} />, { load: ['models', 'owned'], actions: { forkOwned } });
    await userEvent.click(startButton());
    expect(await screen.findByText(/The request was not sent: the same action is still running/)).toBeInTheDocument();
    expect(onStarted).not.toHaveBeenCalled();
    expect(startButton()).toBeEnabled();
  });
});
