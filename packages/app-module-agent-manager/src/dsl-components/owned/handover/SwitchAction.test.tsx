import { hoverTip, liveTooltip } from '#dsl-components/detail/status/liveTooltip.js';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownedDto, ownedRow } from '#commons/situations/sessions.js';
import { prose } from '#dsl-components/logic/log/prose.js';
import type { AdoptReadinessDto, SessionRowDto } from '#dsl-components/shared.js';
import { DaemonStateProvider } from '../DaemonState.js';
import { OwnedBar } from '../bar/OwnedBar.js';
import { renderWithActions as render, stubFetch } from '../testActions.js';
import { render as renderBare } from '#dsl-components/detail/permissions/renderWithFeed.js';

afterEach(() => vi.unstubAllGlobals());

const ID = '11111111-1111-4111-8111-111111111111';
const LIST = { 'GET /owned': { body: { ok: true, generatedAt: 'now', daemon: {}, sessions: [ownedDto({ id: ID })] } } };
const SWITCH = `POST /owned/${ID}/switch`;
const FREE: AdoptReadinessDto = { state: 'free', reasons: [] };
const BUSY: AdoptReadinessDto = { state: 'busy', reasons: ['Tool Bash `node wait.mjs` is running: its process may keep running unseen after the stop', '1 queued message not yet absorbed: they stay as unanswered lines'] };
const UNKNOWN: AdoptReadinessDto = { state: 'unknown', reasons: ['Cannot tell whether something is running (the transcript cannot be read: locked). Treated as busy.'] };

function switched(hostKind: 'hc' | 'stream-json', notes: string[] = []) {
  return { body: { ok: true, session: ownedDto({ id: ID, hostKind, state: hostKind === 'hc' ? 'unobserved' : 'idle', hcAddress: hostKind === 'hc' ? 't7' : undefined }), from: hostKind === 'hc' ? 'stream-json' : 'hc', to: hostKind, forced: false, readiness: FREE, notes } };
}

function bar(overrides: Partial<SessionRowDto>) {
  const onChange = vi.fn();
  render(<OwnedBar session={ownedRow({ sessionId: ID, ...overrides })} onChange={onChange} onForgotten={vi.fn()} />);
  return { onChange };
}

const wrapper = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('[data-adopt-button]');
  if (found === null) {
    throw new Error('no Move button on the page');
  }
  return found;
};

const button = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('[data-adopt-button] button');
  if (found === null) {
    throw new Error('no Move button on the page');
  }
  return found;
};

describe('the hand-over button: the daemon is not running', () => {
  it('is disabled and its title says the daemon is down and how to start it', () => {
    stubFetch({ ...LIST });
    render(
      <DaemonStateProvider down>
        <OwnedBar session={ownedRow({ sessionId: ID, adoptReadiness: FREE })} onChange={vi.fn()} onForgotten={vi.fn()} />
      </DaemonStateProvider>,
    );
    expect(button()).toBeDisabled();
    hoverTip(wrapper());
    expect(liveTooltip().textContent).toMatch(/daemon is not running.*Start the daemon/s);
    expect(screen.getByText('The daemon is not running.')).toBeInTheDocument();
  });
});

describe('the hand-over button: free', () => {
  it('is neutral, says where it moves, and moves at once without a dialog', async () => {
    const { calls } = stubFetch({ ...LIST, [SWITCH]: switched('hc') });
    const { onChange } = bar({ adoptReadiness: FREE });
    await screen.findByLabelText('Permission mode');
    expect(wrapper()).toHaveTextContent('Hand over to Terminal');
    expect(wrapper()).toHaveAttribute('data-readiness', 'free');
    // The readiness is in words even when it is good news.
    await userEvent.click(button());
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ kind: 'updated', session: expect.objectContaining({ id: ID, hostKind: 'hc' }) }));
    expect(screen.queryByRole('dialog')).toBeNull();
    const post = calls.find((call) => call.method === 'POST' && call.path === `/owned/${ID}/switch`);
    expect(post?.body).toEqual({ id: ID, target: 'hc', force: false });
    // No header from the component: the CSRF token and the PIN are the shell fetcher's job.
    expect(post?.headers).toEqual({});
    expect(await screen.findByText(/now runs as a Terminal session \(herdr-core terminal t7\)/)).toBeInTheDocument();
    expect(await screen.findByText(/hc read t7; to close it, run hc kill t7 then hc rm t7/)).toBeInTheDocument();
  });

  // User feedback 2026-12-06: every button gives feedback. The hand-over shows it is busy while the daemon moves the session.
  it('is busy (aria-busy) while the hand-over request runs, then the result is written', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    stubFetch({
      ...LIST,
      [SWITCH]: async () => {
        await gate;
        return switched('hc');
      },
    });
    bar({ adoptReadiness: FREE });
    await screen.findByLabelText('Permission mode');
    await userEvent.click(button());
    await waitFor(() => expect(button()).toHaveAttribute('aria-busy', 'true'));
    release();
    expect(await screen.findByText(/now runs as a Terminal session/)).toBeInTheDocument();
  });

  it('says in its tooltip that the folder must be trusted by Claude Code', async () => {
    stubFetch({ ...LIST });
    bar({ adoptReadiness: FREE });
    await screen.findByLabelText('Permission mode');
    hoverTip(wrapper());
    expect(liveTooltip().textContent).toContain('The folder must be trusted by Claude Code (open claude in it once).');
  });

  it('shows what stays to know after the move (the notes of the daemon)', async () => {
    stubFetch({ ...LIST, [SWITCH]: switched('hc', ['a stale registry file 4242.json (pid 4242) of this session is left in place']) });
    bar({ adoptReadiness: FREE });
    await screen.findByLabelText('Permission mode');
    await userEvent.click(button());
    expect(await screen.findByText(/stale registry file 4242\.json/)).toBeInTheDocument();
  });
});

describe('the hand-over button: busy', () => {
  it('is amber, its LABEL says what it interrupts (not the colour alone), and a click lists the reasons and sends nothing', async () => {
    const { calls } = stubFetch({ ...LIST, [SWITCH]: switched('hc') });
    bar({ adoptReadiness: BUSY });
    await screen.findByLabelText('Permission mode');
    expect(wrapper()).toHaveTextContent('Hand over to Terminal (interrupts 2 running items)');
    expect(wrapper()).toHaveAttribute('data-readiness', 'busy');
    expect(button().querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    await userEvent.click(button());
    const dialog = screen.getByRole('dialog', { name: 'Hand over to Terminal while something runs?' });
    for (const reason of BUSY.reasons) {
      // The words of the daemon are shown as a sentence: no backticks.
      expect(within(dialog).getByText(prose(reason))).toBeInTheDocument();
    }
    // The library Dialog moves the focus on the next animation frame.
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus());
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
  });

  it('after the confirmation it sends force: true, once', async () => {
    const { calls } = stubFetch({ ...LIST, [SWITCH]: switched('hc') });
    const { onChange } = bar({ adoptReadiness: BUSY });
    await screen.findByLabelText('Permission mode');
    await userEvent.click(button());
    await userEvent.click(screen.getByRole('button', { name: 'Hand over anyway' }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const posts = calls.filter((call) => call.method === 'POST' && call.path === `/owned/${ID}/switch`);
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({ id: ID, target: 'hc', force: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a failure after the confirmation stays in the dialog with the daemon text and the command to resume by hand', async () => {
    stubFetch({ ...LIST, [SWITCH]: { status: 422, body: { ok: false, error: { code: 'switch-target-failed', message: 'The session was stopped on stream-json but could not be started on hc', hint: 'Resume it by hand: cd "/work" and run: claude --resume 1111' } } } });
    const { onChange } = bar({ adoptReadiness: BUSY });
    await screen.findByLabelText('Permission mode');
    await userEvent.click(button());
    await userEvent.click(screen.getByRole('button', { name: 'Hand over anyway' }));
    expect(await screen.findByText(/could not be started on hc.*Resume it by hand/)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('the hand-over button: unknown', () => {
  it('is amber as well (never free), says it cannot tell, and asks for the confirmation', async () => {
    stubFetch({ ...LIST, [SWITCH]: switched('hc') });
    bar({ adoptReadiness: UNKNOWN });
    await screen.findByLabelText('Permission mode');
    expect(wrapper()).toHaveTextContent('Hand over to Terminal (cannot tell what runs)');
    expect(wrapper()).toHaveAttribute('data-readiness', 'unknown');
    await userEvent.click(button());
    const dialog = screen.getByRole('dialog', { name: 'Hand over to Terminal without knowing what runs?' });
    expect(within(dialog).getByText(UNKNOWN.reasons[0] as string)).toBeInTheDocument();
  });
});

describe('the hand-over button: unknown because it is still settling', () => {
  it('says to wait a few seconds, in the label and in the confirmation', async () => {
    stubFetch({ ...LIST, [SWITCH]: switched('hc') });
    bar({ adoptReadiness: { state: 'unknown', reasons: ['Cannot tell whether something is running (the session went idle 0.4 s ago and is still settling). Treated as busy.'] } });
    await screen.findByLabelText('Permission mode');
    expect(wrapper()).toHaveTextContent('Hand over to Terminal (just finished a turn: wait a few seconds and try again)');
    await userEvent.click(button());
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Wait a few seconds and try again\. Or hand over now/)).toBeInTheDocument();
    expect(within(dialog).getByText('The folder must be trusted by Claude Code (open claude in it once).')).toBeInTheDocument();
  });
});

describe('the server recomputes: its answer wins over the colour of the page', () => {
  it('a button that said free opens the dialog with the reasons the daemon found, and sends force only after the confirmation', async () => {
    let attempts = 0;
    const { calls } = stubFetch({
      ...LIST,
      [SWITCH]: () => {
        attempts += 1;
        return attempts === 1
          ? { status: 409, body: { ok: false, error: { code: 'switch-not-ready', message: 'The session is not free to move to hc: A turn is running: its partial answer is lost', hint: 'Wait for it to finish, or confirm these items and send the switch again with force' } } }
          : switched('hc');
      },
    });
    const { onChange } = bar({ adoptReadiness: FREE });
    await screen.findByLabelText('Permission mode');
    await userEvent.click(button());
    const dialog = await screen.findByRole('dialog', { name: 'Hand over to Terminal while something runs?' });
    expect(dialog).toHaveTextContent('A turn is running: its partial answer is lost');
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hand over anyway' }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(calls.filter((call) => call.method === 'POST' && call.path === `/owned/${ID}/switch`).map((call) => call.body)).toEqual([
      { id: ID, target: 'hc', force: false },
      { id: ID, target: 'hc', force: true },
    ]);
  });

  it('any other refusal of a free click is shown under the buttons with its hint, and nothing moves', async () => {
    stubFetch({ ...LIST, [SWITCH]: { status: 422, body: { ok: false, error: { code: 'switch-untrusted-folder', message: 'The folder is not trusted by Claude Code', hint: 'Trust it once, then switch again (nothing was stopped)' } } } });
    const { onChange } = bar({ adoptReadiness: FREE });
    await screen.findByLabelText('Permission mode');
    await userEvent.click(button());
    expect(await screen.findByText(/not trusted by Claude Code.*nothing was stopped/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('the hand-over button on a terminal session', () => {
  it('hands it over to Web', async () => {
    const { calls } = stubFetch({ [SWITCH]: switched('stream-json') });
    const { onChange } = bar({ host: 'hc', ownedState: 'unobserved', alive: true, adoptReadiness: FREE });
    expect(wrapper()).toHaveTextContent('Hand over to Web');
    await userEvent.click(button());
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ id: ID, target: 'stream-json', force: false });
    expect(await screen.findByText(/now runs as a Web session/)).toBeInTheDocument();
  });

  it('is not offered for an ended session, a background session or a discovered one', () => {
    stubFetch({ ...LIST });
    for (const overrides of [{ ownedState: 'exited' as const, alive: false }, { host: 'bg' as const }, { launchedBy: 'discovered' as const, host: null, ownedState: undefined }]) {
      const { unmount } = render(<OwnedBar session={ownedRow({ sessionId: ID, adoptReadiness: FREE, ...overrides })} onChange={vi.fn()} onForgotten={vi.fn()} />);
      expect(document.querySelector('[data-adopt-button]')).toBeNull();
      unmount();
    }
  });
});

describe('the Start button after a failed hand-over', () => {
  const FAILURE = { at: 1, target: 'hc' as const, reason: 'hc run refused (busy)' };

  it('a stopped hc record shows the failure and a "Start on Web" button that sends the same switch route, without force', async () => {
    const { calls } = stubFetch({ [SWITCH]: switched('stream-json') });
    const { onChange } = bar({ host: 'hc', ownedState: 'unobserved', alive: false, switchFailure: { ...FAILURE, target: 'stream-json' } });
    expect(wrapper()).toHaveTextContent('Start on Web');
    expect(screen.getAllByText(/The last hand-over to Web failed/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/hc run refused \(busy\)/).length).toBeGreaterThan(0);
    await userEvent.click(button());
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ kind: 'updated', session: expect.objectContaining({ id: ID, hostKind: 'stream-json' }) }));
    expect(calls.find((call) => call.method === 'POST' && call.path === `/owned/${ID}/switch`)?.body).toEqual({ id: ID, target: 'stream-json', force: false });
  });

  it('a refusal of the start (another process holds the session) is written under the buttons with its hint', async () => {
    stubFetch({ ...LIST, [SWITCH]: { status: 409, body: { ok: false, error: { code: 'session-held', message: 'the session is held by another live process: pid 7777', hint: 'end that process, then switch again' } } } });
    bar({ host: 'stream-json', ownedState: 'exited', alive: false, switchFailure: FAILURE });
    await userEvent.click(button());
    expect(await screen.findByText(/held by another live process: pid 7777/)).toBeInTheDocument();
  });
});

describe('a draft in the terminal', () => {
  it('opens the confirmation with the server words (the page could not know), and force is sent only after it', async () => {
    let attempts = 0;
    const { calls } = stubFetch({
      ...LIST,
      [SWITCH]: () => {
        attempts += 1;
        return attempts === 1
          ? { status: 409, body: { ok: false, error: { code: 'switch-draft', message: 'the terminal t7 has text typed in its prompt (half typed): ending claude would lose it', hint: 'clear the draft or force: the draft will be lost' } } }
          : switched('stream-json');
      },
    });
    bar({ adoptReadiness: FREE });
    await screen.findByLabelText('Permission mode');
    await userEvent.click(button());
    expect(await screen.findByRole('dialog')).toHaveTextContent(/half typed/);
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1);
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hand over anyway' }));
    await waitFor(() => expect(calls.filter((call) => call.method === 'POST')).toHaveLength(2));
    expect(calls.filter((call) => call.method === 'POST')[1]?.body).toMatchObject({ force: true });
  });
});

describe('the hand-over icon of the one-line header: plain, structured tooltip, state in a part of the glyph', () => {
  function compactBar(adoptReadiness: AdoptReadinessDto) {
    return render(
      <OwnedBar session={ownedRow({ sessionId: ID, adoptReadiness })} onChange={vi.fn()} onForgotten={vi.fn()} inline={{ slot: document.body }} />,
    );
  }

  it('the tooltip lists one row per kind of thing that is interrupted with its count, never the whole reasons, and says a click shows the details', async () => {
    stubFetch({ ...LIST });
    compactBar(BUSY);
    await screen.findByLabelText('Permission mode');
    hoverTip(button());
    const text = liveTooltip().textContent ?? '';
    expect(text).toContain('Tools and background tasks');
    expect(text).toContain('Queued messages');
    expect(text).toContain('click to review what it interrupts');
    // The whole sentences (and their backticks) are for the confirmation of the hand-over button.
    expect(text).not.toContain('node wait.mjs');
    expect(text).not.toContain('`');
    expect(text.length).toBeLessThan(200);
  });

  it('is a plain ghost icon: no text, no pill, no coloured tint, and the name says the state in words', async () => {
    for (const [readiness, words] of [
      [FREE, 'Hand over to Terminal: nothing is running'],
      [BUSY, 'Hand over to Terminal (interrupts 2 running items)'],
      [UNKNOWN, 'Hand over to Terminal (cannot tell what runs)'],
    ] as const) {
      stubFetch({ ...LIST });
      const { unmount } = render(
        <OwnedBar session={ownedRow({ sessionId: ID, adoptReadiness: readiness })} onChange={vi.fn()} onForgotten={vi.fn()} inline={{ slot: document.body }} />,
      );
      await screen.findByLabelText('Permission mode');
      const found = screen.getByRole('button', { name: words });
      expect(found.textContent).toBe('');
      const wrapper = found.closest('[data-adopt-button]');
      expect(wrapper).toHaveAttribute('data-readiness');
      expect(wrapper?.querySelector('svg')).toBeInTheDocument();
      unmount();
    }
  });

  it('a click on a busy session still asks for the confirmation first', async () => {
    const { calls } = stubFetch({ ...LIST });
    const { unmount } = compactBar(BUSY);
    await screen.findByLabelText('Permission mode');
    await userEvent.click(button());
    expect(screen.getByRole('dialog', { name: 'Hand over to Terminal while something runs?' })).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
  });
});

describe('the hand-over button: the page action switchOwned', () => {
  it('a page that did not wire it says how to wire it under the buttons and sends nothing', async () => {
    const { calls } = stubFetch({ ...LIST });
    renderBare(<OwnedBar session={ownedRow({ sessionId: ID, adoptReadiness: FREE })} onChange={vi.fn()} onForgotten={vi.fn()} />);
    await userEvent.click(button());
    expect(await screen.findByText(/does not run \$actions\.switchOwned/)).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    expect(button()).toBeEnabled();
  });

  it('an action that sent nothing (another hand-over is still running) is said under the buttons, and nothing moves', async () => {
    stubFetch({ ...LIST });
    const switchOwned = vi.fn().mockResolvedValue(undefined);
    const onChange = vi.fn();
    render(<OwnedBar session={ownedRow({ sessionId: ID, adoptReadiness: FREE })} onChange={onChange} onForgotten={vi.fn()} />, { actions: { switchOwned } });
    await userEvent.click(button());
    expect(await screen.findByText(/The request was not sent: the same action is still running/)).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    expect(button()).toBeEnabled();
  });
});
