import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownedDto, ownedRow } from '../logic/fixtures.js';
import type { OwnedSessionDto } from '../shared.js';
import { chipClass } from '../ui/Chip.js';
import { BG_NO_INTERRUPT, BG_NO_MODE, OwnedBar, RESUME_TEXT } from './OwnedBar.js';
import { DaemonStateProvider } from './DaemonState.js';
import { stubFetch } from './testFetch.js';

afterEach(() => vi.unstubAllGlobals());

const ID = '11111111-1111-4111-8111-111111111111';
const listed = (...sessions: OwnedSessionDto[]) => ({ body: { ok: true, generatedAt: 'now', daemon: {}, sessions } });

function bar(row = ownedRow({ sessionId: ID })) {
  const onChange = vi.fn();
  const onForgotten = vi.fn();
  render(<OwnedBar session={row} onChange={onChange} onForgotten={onForgotten} />);
  return { onChange, onForgotten };
}

describe('OwnedBar: a discovered session', () => {
  it('renders nothing and asks nothing', () => {
    const { calls } = stubFetch({});
    const { container } = render(<OwnedBar session={ownedRow({ launchedBy: 'discovered', host: null, ownedState: undefined })} onChange={vi.fn()} onForgotten={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
    expect(calls).toHaveLength(0);
  });
});

describe('OwnedBar: a live Web session', () => {
  it('shows its host, offers Stop and the permission mode, and no Resume or Forget', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, permissionMode: 'acceptEdits', model: 'haiku' })) });
    bar();
    expect(document.querySelector('[data-host-badge="stream-json"]')).toHaveTextContent('Web');
    const mode = await screen.findByLabelText('Permission mode');
    await waitFor(() => expect(mode).toHaveValue('acceptEdits'));
    expect(screen.getByRole('button', { name: /Stop/ })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Resume/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Forget' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Interrupt' })).toBeNull();
  });

  it('Interrupt is offered while a turn runs and posts to the owned route', async () => {
    const { calls } = stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, state: 'running' })), [`POST /owned/${ID}/interrupt`]: { body: { ok: true, sessionId: ID, stillQueued: [], cancelled: [] } } });
    bar(ownedRow({ sessionId: ID, ownedState: 'running' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Interrupt' }));
    expect(await screen.findByText('The running turn was interrupted.')).toBeInTheDocument();
    expect(calls.find((call) => call.method === 'POST')?.headers['X-Agent-Manager-Csrf']).toBe('test-token');
  });

  it('Stop asks first, says what ends, then posts and reports the state the daemon returned', async () => {
    const exited = ownedDto({ id: ID, status: 'exited', state: 'exited' });
    const { calls } = stubFetch({ 'GET /owned': listed(ownedDto({ id: ID })), [`POST /owned/${ID}/stop`]: { body: { ok: true, session: exited } } });
    const { onChange } = bar();
    await userEvent.click(await screen.findByRole('button', { name: /Stop/ }));
    const dialog = screen.getByRole('dialog', { name: 'Stop this session?' });
    expect(dialog).toHaveTextContent('The session ends');
    // Nothing was sent by opening the dialog, and the focus starts on Cancel.
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    // The library Dialog moves the focus on the next animation frame.
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus());
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stop the session' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ kind: 'updated', session: exited }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a refused Stop stays in the dialog with the daemon text', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID })), [`POST /owned/${ID}/stop`]: { status: 409, body: { ok: false, error: { code: 'session-not-live', message: 'The session is not live', hint: 'Reload the page' } } } });
    const { onChange } = bar();
    await userEvent.click(await screen.findByRole('button', { name: /Stop/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Stop the session' }));
    expect(await screen.findByText('The session is not live. Reload the page')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('the Stop dialog waits while the request runs (both buttons off, Escape does nothing), shows a refusal inside, and a retry closes it', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let attempt = 0;
    const exited = ownedDto({ id: ID, status: 'exited', state: 'exited' });
    stubFetch({
      'GET /owned': listed(ownedDto({ id: ID })),
      [`POST /owned/${ID}/stop`]: async () => {
        attempt += 1;
        if (attempt === 1) {
          await gate;
          return { status: 409, body: { ok: false, error: { code: 'session-not-live', message: 'The session is not live', hint: 'Reload the page' } } };
        }
        return { body: { ok: true, session: exited } };
      },
    });
    bar();
    await userEvent.click(await screen.findByRole('button', { name: /Stop/ }));
    const dialog = screen.getByRole('dialog', { name: 'Stop this session?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stop the session' }));
    // Running: the confirm button waits, Cancel and the close control are off, Escape keeps the dialog.
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Stop the session' })).toHaveAttribute('aria-busy', 'true'));
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Close dialog' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Stop this session?' })).toBeInTheDocument();
    release();
    // The failure is inside the open dialog, and the buttons are back.
    expect(await within(dialog).findByText('The session is not live. Reload the page')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeEnabled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stop the session' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(attempt).toBe(2);
  });

  it('changes the permission mode through the owned route and says so', async () => {
    const { calls } = stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, permissionMode: 'default' })), [`POST /owned/${ID}/permission-mode`]: { body: { ok: true, sessionId: ID, mode: 'plan' } } });
    bar();
    const mode = await screen.findByLabelText('Permission mode');
    await waitFor(() => expect(mode).toHaveValue('default'));
    await userEvent.selectOptions(mode, 'plan');
    expect(await screen.findByText('The permission mode is now plan.')).toBeInTheDocument();
    expect(calls.find((call) => call.method === 'POST')).toMatchObject({ path: `/owned/${ID}/permission-mode`, body: { mode: 'plan' } });
  });

  it('a mode the list does not know is shown as it is, never replaced', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, permissionMode: 'dontAsk' })) });
    bar();
    const mode = await screen.findByLabelText('Permission mode');
    await waitFor(() => expect(mode).toHaveValue('dontAsk'));
  });
});

describe('OwnedBar: a turn that ended in an error', () => {
  it('shows the error text in a notice row, and the model hint when the text names the model', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, model: 'claude-haiku-4-5', lastResult: { subtype: 'success', isError: true, text: 'Problem with claude-haiku-4-5', at: 5 } })) });
    bar();
    const row = await screen.findByText('The last turn ended in an error');
    const group = screen.getByRole('group', { name: /^Error:\s*The last turn ended in an error$/ });
    expect(row.closest('[role="group"]')).toBe(group);
    expect(group).toHaveTextContent('Problem with claude-haiku-4-5');
    expect(group).toHaveTextContent('choose another model');
  });

  it('shows nothing when the last result is not an error, and the notice can be dismissed', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, lastResult: { subtype: 'success', isError: false, text: 'done', at: 5 } })) });
    bar();
    await screen.findByLabelText('Permission mode');
    expect(screen.queryByRole('list', { name: 'Last result' })).toBeNull();
  });

  it('Dismiss hides the notice', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, lastResult: { subtype: 'success', isError: true, text: 'boom', at: 5 } })) });
    bar();
    await userEvent.click(await screen.findByRole('button', { name: /Dismiss: The last turn ended in an error/ }));
    expect(screen.queryByRole('list', { name: 'Last result' })).toBeNull();
  });
});

describe('OwnedBar: an interrupted session', () => {
  const interrupted = () => ownedRow({ sessionId: ID, ownedState: 'interrupted', alive: false, state: 'ended' });

  it('says honestly what Resume restores and what it does not, and Resume posts then reports the new state', async () => {
    const resumed = ownedDto({ id: ID, state: 'idle', status: 'live' });
    const { calls } = stubFetch({
      'GET /owned': listed(ownedDto({ id: ID, status: 'interrupted', state: 'interrupted', resumable: true })),
      [`POST /owned/${ID}/resume`]: { body: { ok: true, session: resumed } },
    });
    const { onChange } = bar(interrupted());
    expect(screen.getByText(/the daemon that ran it ended while it was live/)).toBeInTheDocument();
    expect(screen.getByText(RESUME_TEXT)).toHaveTextContent('NOT replayed');
    expect(document.querySelector('[data-owned-state="interrupted"]')).toHaveTextContent('Interrupted');
    await userEvent.click(await screen.findByRole('button', { name: 'Resume' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ kind: 'updated', session: resumed }));
    // The shell fetcher sends {} for a write without a body; the point is that no acknowledgeLeftover goes along.
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({});
    expect(await screen.findByText(/Send your message again if the lost turn still matters/)).toBeInTheDocument();
  });


  // User feedback 2026-12-06: every button gives feedback. While the request runs, Resume shows it is busy (aria-busy, no second click), then the note says the outcome.
  it('Resume is busy (aria-busy, disabled) while its request runs, and the outcome is written after', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const resumed = ownedDto({ id: ID, state: 'idle', status: 'live' });
    stubFetch({
      'GET /owned': listed(ownedDto({ id: ID, status: 'interrupted', state: 'interrupted', resumable: true })),
      [`POST /owned/${ID}/resume`]: async () => {
        await gate;
        return { body: { ok: true, session: resumed } };
      },
    });
    bar(interrupted());
    await userEvent.click(await screen.findByRole('button', { name: 'Resume' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Resume/ })).toHaveAttribute('aria-busy', 'true'));
    release();
    expect(await screen.findByText(/The session was resumed/)).toBeInTheDocument();
  });

  // User feedback 2026-12-06: Resume was a filled square button next to plain icon buttons; it is the same kind of icon button as Stop, Forget and Fork, with the circle-fading-play glyph.
  it('Resume is a plain icon button like Forget: same classes, the circle-fading-play glyph, no visible text', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'interrupted', state: 'interrupted', resumable: true })) });
    render(<OwnedBar session={interrupted()} onChange={vi.fn()} onForgotten={vi.fn()} inline={{ slot: document.body.appendChild(document.createElement('div')) }} />);
    const resume = await screen.findByRole('button', { name: 'Resume' });
    const forget = screen.getByRole('button', { name: 'Forget' });
    expect(resume.className).toBe(forget.className);
    expect(resume.textContent).toBe('');
    expect(resume.querySelector('svg.lucide-circle-fading-play')).not.toBeNull();
  });
  // User feedback 2026-12-06: the Stop glyph is red and the Resume glyph blue so the effect reads at a glance; the colour sits on the svg, the button keeps the shared icon-button box.
  it('inline: the Stop glyph is red (text-danger-text) and Interrupt, sharing the square glyph, keeps no colour', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'live', state: 'running' })) });
    render(<OwnedBar session={ownedRow({ sessionId: ID, ownedState: 'running' })} onChange={vi.fn()} onForgotten={vi.fn()} inline={{ slot: document.body.appendChild(document.createElement('div')) }} />);
    const stop = await screen.findByRole('button', { name: 'Stop' });
    expect(stop.querySelector('svg')).toHaveClass('text-danger-text');
    const interrupt = await screen.findByRole('button', { name: 'Interrupt' });
    expect(interrupt.querySelector('svg')?.getAttribute('class')).not.toMatch(/text-danger-text|text-hue-blue/);
  });

  it.each([
    ['Resume', {}],
    ['Resume anyway', { leftoverPid: 4242 }],
  ] as const)('inline: the "%s" glyph is blue (text-hue-blue)', async (name, extra) => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'interrupted', state: 'interrupted', resumable: true, ...extra })) });
    render(<OwnedBar session={interrupted()} onChange={vi.fn()} onForgotten={vi.fn()} inline={{ slot: document.body.appendChild(document.createElement('div')) }} />);
    const resume = await screen.findByRole('button', { name });
    expect(resume.querySelector('svg')).toHaveClass('text-hue-blue');
  });

  it('with a leftover claude process, Resume becomes Resume anyway behind a confirmation that names the pid, and sends the acknowledgement', async () => {
    const { calls } = stubFetch({
      'GET /owned': listed(ownedDto({ id: ID, status: 'interrupted', state: 'interrupted', resumable: true, leftoverPid: 4242 })),
      [`POST /owned/${ID}/resume`]: { body: { ok: true, session: ownedDto({ id: ID }) } },
    });
    bar(interrupted());
    await userEvent.click(await screen.findByRole('button', { name: 'Resume anyway' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('pid 4242');
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Resume anyway' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ acknowledgeLeftover: true }));
  });

  it('a session that cannot be resumed says why (the daemon note) and offers Forget, never a dead Resume', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'interrupted', state: 'interrupted', resumable: false, note: 'The transcript of this session is gone.' })) });
    bar(interrupted());
    expect(await screen.findByText('The transcript of this session is gone.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Resume/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Forget' })).toBeEnabled();
  });

  it('Forget asks first, then posts and tells the page to leave the session', async () => {
    const { calls } = stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'interrupted', state: 'interrupted', resumable: true })), [`POST /owned/${ID}/forget`]: { body: { ok: true, id: ID } } });
    const { onChange, onForgotten } = bar(interrupted());
    await userEvent.click(await screen.findByRole('button', { name: 'Forget' }));
    expect(screen.getByRole('dialog', { name: 'Forget this session?' })).toHaveTextContent('transcript file of Claude Code stays on disk');
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Forget it' }));
    await waitFor(() => expect(onForgotten).toHaveBeenCalled());
    expect(onChange).toHaveBeenCalledWith({ kind: 'forgotten', id: ID });
  });
});

describe('OwnedBar: an exited session', () => {
  it('shows how the process ended with its stderr', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'exited', state: 'exited', resumable: true, exit: { cause: 'crashed', code: 1, signal: null, by: 'self', stderrTail: 'Error: out of memory', at: 5 } })) });
    bar(ownedRow({ sessionId: ID, ownedState: 'exited', alive: false, state: 'ended' }));
    expect(await screen.findByText('The claude process crashed (exit code 1). Nothing is lost: Resume brings the conversation back.')).toBeInTheDocument();
    expect(screen.getByText('Error: out of memory')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Resume' })).toBeInTheDocument();
  });

  it('closed by the daemon shutdown: says the daemon was stopped, not "the process ended"', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'exited', state: 'exited', resumable: true, note: 'the session was closed when the daemon stopped', exit: { cause: 'closed', code: 0, signal: null, by: 'daemon-shutdown', stderrTail: '', at: 5 } })) });
    bar(ownedRow({ sessionId: ID, ownedState: 'exited', alive: false, state: 'ended' }));
    expect(await screen.findByText('The agent-manager daemon was stopped, which closed this session. Nothing is lost: Resume brings the conversation back.')).toBeInTheDocument();
    expect(screen.queryByText(/The claude process ended/)).toBeNull();
  });

  it('stopped by the user: says you stopped it', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'exited', state: 'exited', resumable: true, exit: { cause: 'closed', code: 0, signal: null, by: 'user', stderrTail: '', at: 5 } })) });
    bar(ownedRow({ sessionId: ID, ownedState: 'exited', alive: false, state: 'ended' }));
    expect(await screen.findByText('You stopped this session. Nothing is lost: Resume brings the conversation back.')).toBeInTheDocument();
  });

  it('the one-line header shows a text badge exit:N for the ended session, not a bare icon', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'exited', state: 'exited', resumable: true, exit: { cause: 'crashed', code: 1, signal: null, by: 'self', stderrTail: '', at: 5 } })) });
    render(<OwnedBar session={ownedRow({ sessionId: ID, ownedState: 'exited', alive: false, state: 'ended' })} onChange={vi.fn()} onForgotten={vi.fn()} inline={{ slot: document.body.appendChild(document.createElement('div')) }} />);
    const badge = await waitFor(() => {
      const found = document.querySelector('[data-owned-state="exited"]');
      expect(found).toHaveTextContent('exit:1');
      return found as HTMLElement;
    });
    expect(badge.className).toContain(chipClass('warning'));
    expect(badge.querySelector('.sr-only')).toBeNull();
  });

  it('not resumable: says it cannot be resumed and keeps the daemon note, no Resume promise', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'exited', state: 'exited', resumable: false, note: 'The transcript of this session is gone.', exit: { cause: 'crashed', code: 2, signal: null, by: 'self', stderrTail: '', at: 5 } })) });
    bar(ownedRow({ sessionId: ID, ownedState: 'exited', alive: false, state: 'ended' }));
    expect(await screen.findByText('The claude process crashed (exit code 2). It cannot be resumed from here.')).toBeInTheDocument();
    expect(screen.getByText('The transcript of this session is gone.')).toBeInTheDocument();
    expect(screen.queryByText(/Nothing is lost/)).toBeNull();
  });
});

describe('OwnedBar: a Terminal session', () => {
  it('shows the host and no daemon actions (the terminal is not ours to stop), and does not ask the daemon', () => {
    const { calls } = stubFetch({});
    bar(ownedRow({ sessionId: ID, host: 'hc', ownedState: 'unobserved' }));
    expect(document.querySelector('[data-host-badge="hc"]')).toHaveTextContent('Terminal');
    // The only action is the hand-over button (back to Web): no stop, interrupt or resume.
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Hand over to Web']);
    expect(calls).toHaveLength(0);
  });
});

describe('OwnedBar: a Background session', () => {
  const JOB = 'abcd1234';
  const bgDto = (over: Partial<OwnedSessionDto> = {}) => ownedDto({ id: ID, hostKind: 'bg', jobId: JOB, attachCommand: `claude attach ${JOB}`, state: 'idle', bgState: 'done', permissionMode: 'default', ...over });
  const bgRow = (over: Parameters<typeof ownedRow>[0] = {}) => ownedRow({ sessionId: ID, host: 'bg', ownedState: 'idle', ...over });

  it('shows the Background badge, the attach command with a Copy button that copies exactly it, and no X1 controls', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    stubFetch({ 'GET /owned': listed(bgDto()) });
    bar(bgRow());
    expect(document.querySelector('[data-host-badge="bg"]')).toHaveTextContent('Background');
    expect(await screen.findByText(`claude attach ${JOB}`)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith(`claude attach ${JOB}`);
    expect(await screen.findByText('Copied')).toBeInTheDocument();
    // Interrupt and the permission mode are rendered, disabled, with the reason in words.
    expect(screen.getByRole('button', { name: 'Interrupt' })).toBeDisabled();
    // The explanation is a disclosure: open it, the disabled mode select and the reason are inside.
    await userEvent.click(screen.getByRole('button', { name: /Why are Interrupt and Permission mode not available/ }));
    expect(screen.getByLabelText('Permission mode')).toBeDisabled();
    expect(screen.getAllByText(BG_NO_INTERRUPT).length).toBeGreaterThan(0);
    expect(screen.getByText(BG_NO_MODE)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Stop/ })).toBeEnabled();
  });

  it('says so when the clipboard is not available, with the command to select', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    stubFetch({ 'GET /owned': listed(bgDto()) });
    bar(bgRow());
    await userEvent.click(await screen.findByRole('button', { name: 'Copy' }));
    // The command stays on screen, selectable, next to the reason.
    expect(await screen.findByRole('alert')).toHaveTextContent(/Copy failed.*clipboard is only available.*copy it by hand/);
    expect(screen.getByText('claude attach abcd1234')).toBeInTheDocument();
  });

  it('a waiting session shows the panel that names what it waits on and where to answer, with no Allow or Deny', async () => {
    stubFetch({ 'GET /owned': listed(bgDto({ state: 'requires_action', waitingFor: 'permission prompt', bgState: 'blocked' })) });
    bar(bgRow({ ownedState: 'requires_action' }));
    expect(await screen.findByText('Answer in a terminal: this session waits on a permission prompt')).toBeInTheDocument();
    expect(document.querySelector('[data-owned-state="requires_action"]')).toHaveTextContent('Waiting in the terminal');
    expect(screen.queryByRole('button', { name: /Allow|Deny/ })).toBeNull();
  });

  it('shows why the state may be stale when the daemon cannot read claude agents', async () => {
    stubFetch({ 'GET /owned': listed(bgDto({ observeError: 'claude agents --json failed (exit 1)' })) });
    bar(bgRow());
    expect(await screen.findByText(/state shown may be stale: claude agents --json failed \(exit 1\)/)).toBeInTheDocument();
  });

  it('Stop names claude stop and respawn, then posts to the owned stop route', async () => {
    const exited = bgDto({ status: 'exited', state: 'exited', resumable: true });
    const { calls } = stubFetch({ 'GET /owned': listed(bgDto()), [`POST /owned/${ID}/stop`]: { body: { ok: true, session: exited } } });
    const { onChange } = bar(bgRow());
    await userEvent.click(await screen.findByRole('button', { name: /Stop/ }));
    expect(screen.getByRole('dialog', { name: 'Stop this session?' })).toHaveTextContent(/claude stop.*claude respawn/);
    await userEvent.click(screen.getByRole('button', { name: 'Stop the session' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ kind: 'updated', session: exited }));
    expect(calls.some((call) => call.path === `/owned/${ID}/stop`)).toBe(true);
  });

  it('inline: the Resume (claude respawn) glyph of a background session is blue (text-hue-blue)', async () => {
    stubFetch({ 'GET /owned': listed(bgDto({ status: 'exited', state: 'exited', resumable: true })) });
    render(<OwnedBar session={bgRow({ ownedState: 'exited', alive: false, state: 'ended' })} onChange={vi.fn()} onForgotten={vi.fn()} inline={{ slot: document.body.appendChild(document.createElement('div')) }} />);
    const resume = await screen.findByRole('button', { name: 'Resume (claude respawn)' });
    expect(resume.querySelector('svg')).toHaveClass('text-hue-blue');
  });

  it('an ended one offers Resume (claude respawn) and Forget, which says it also removes the session from the supervisor', async () => {
    const live = bgDto();
    const { calls } = stubFetch({
      'GET /owned': listed(bgDto({ status: 'exited', state: 'exited', resumable: true })),
      [`POST /owned/${ID}/resume`]: { body: { ok: true, session: live } },
      [`POST /owned/${ID}/forget`]: { body: { ok: true, id: ID } },
    });
    const { onChange, onForgotten } = bar(bgRow({ ownedState: 'exited', alive: false, state: 'ended' }));
    await userEvent.click(await screen.findByRole('button', { name: /Resume \(claude respawn\)/ }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ kind: 'updated', session: live }));
    expect(await screen.findByText(/restarted with claude respawn/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Forget' }));
    expect(screen.getByRole('dialog', { name: 'Forget this session?' })).toHaveTextContent(/claude rm.*removed from the Claude Code supervisor/);
    await userEvent.click(screen.getByRole('button', { name: 'Forget it' }));
    await waitFor(() => expect(onForgotten).toHaveBeenCalled());
    expect(calls.filter((call) => call.method === 'POST').map((call) => call.path)).toEqual([`/owned/${ID}/resume`, `/owned/${ID}/forget`]);
  });
});

describe('OwnedBar: the daemon is not running', () => {
  function barDown(row: ReturnType<typeof ownedRow>) {
    const { calls } = stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, status: 'exited', state: 'exited', resumable: true })) });
    render(
      <DaemonStateProvider down>
        <OwnedBar session={row} onChange={vi.fn()} onForgotten={vi.fn()} />
      </DaemonStateProvider>,
    );
    return calls;
  }

  it('Interrupt, Stop and the permission mode of a live Web session are off, with the fix, and nothing is sent', async () => {
    const calls = barDown(ownedRow({ sessionId: ID, ownedState: 'running' }));
    const interrupt = await screen.findByRole('button', { name: 'Interrupt' });
    const stop = screen.getByRole('button', { name: /Stop/ });
    expect(interrupt).toBeDisabled();
    expect(stop).toBeDisabled();
    await userEvent.click(stop);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    expect(screen.getByLabelText('Permission mode')).toBeDisabled();
  });

  it('Resume and Forget of an ended session are off and a muted line has the Start the daemon button', async () => {
    barDown(ownedRow({ sessionId: ID, ownedState: 'exited', alive: false }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Resume/ })).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Forget' })).toBeDisabled();
    expect(document.querySelector('[data-daemon-down]')).toHaveTextContent('The daemon is not running.');
  });
});

describe('OwnedBar: the one-line header mode row', () => {
  it('does not cap the select width (the label "default: ask before each tool" was cut) and is the small (toolbar) size of the base select', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, permissionMode: 'default' })) });
    render(<OwnedBar session={ownedRow({ sessionId: ID })} onChange={vi.fn()} onForgotten={vi.fn()} inline={{ slot: null }} />);
    await screen.findByLabelText('Permission mode');
    const row = document.querySelector<HTMLElement>('[data-owned-mode]');
    expect(row?.className).not.toContain('max-w-[11rem]');
    expect(row?.querySelector('select')?.className).toContain('py-0.5');
  });
});

describe('OwnedBar: YOLO in the header (#192)', () => {
  it('asks for a confirmation that says what it lifts; Cancel sends nothing', async () => {
    const { calls } = stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, permissionMode: 'default' })) });
    bar();
    const mode = await screen.findByLabelText('Permission mode');
    await waitFor(() => expect(mode).toHaveValue('default'));
    await userEvent.selectOptions(mode, 'bypassPermissions');
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/every tool runs without asking/i);
    expect(dialog).toHaveTextContent(/guardrails plugin still applies, but only to what its rules cover/i);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
    expect(mode).toHaveValue('default');
  });

  it('Confirm posts the mode through the PIN-class route and says so', async () => {
    const { calls } = stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, permissionMode: 'default' })), [`POST /owned/${ID}/permission-mode`]: { body: { ok: true, sessionId: ID, mode: 'bypassPermissions' } } });
    bar();
    const mode = await screen.findByLabelText('Permission mode');
    await waitFor(() => expect(mode).toHaveValue('default'));
    await userEvent.selectOptions(mode, 'bypassPermissions');
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Turn YOLO on/ }));
    expect(await screen.findByText('The permission mode is now bypassPermissions.')).toBeInTheDocument();
    expect(calls.find((call) => call.method === 'POST')).toMatchObject({ path: `/owned/${ID}/permission-mode`, body: { mode: 'bypassPermissions' } });
  });

  it('a refusal of Claude Code (the session was not started to allow it) is shown in the dialog with its text', async () => {
    stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, permissionMode: 'default' })), [`POST /owned/${ID}/permission-mode`]: { status: 409, body: { ok: false, error: { code: 'control-refused', message: 'set_permission_mode refused: bypass not available', hint: 'launch the session in YOLO from the New session dialog' } } } });
    bar();
    const mode = await screen.findByLabelText('Permission mode');
    await waitFor(() => expect(mode).toHaveValue('default'));
    await userEvent.selectOptions(mode, 'bypassPermissions');
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Turn YOLO on/ }));
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(/bypass not available.*launch the session in YOLO/);
  });

  it('a session already in YOLO shows a red marker next to the select, and leaving it needs no confirmation', async () => {
    const { calls } = stubFetch({ 'GET /owned': listed(ownedDto({ id: ID, permissionMode: 'bypassPermissions' })), [`POST /owned/${ID}/permission-mode`]: { body: { ok: true, sessionId: ID, mode: 'plan' } } });
    bar();
    const mode = await screen.findByLabelText('Permission mode');
    await waitFor(() => expect(mode).toHaveValue('bypassPermissions'));
    expect(document.querySelector('[data-yolo-active]')).toHaveTextContent('YOLO');
    await userEvent.selectOptions(mode, 'plan');
    expect(await screen.findByText('The permission mode is now plan.')).toBeInTheDocument();
    expect(calls.find((call) => call.method === 'POST')).toMatchObject({ body: { mode: 'plan' } });
  });
});

describe('OwnedBar: a terminal of OpenCode or Codex (#189)', () => {
  const NOTE = "waiting for the first message: Codex writes its session only then; not covered by the Claude guardrails plugin: answer Codex's permission prompts in its terminal";
  const toolRow = (over: Parameters<typeof ownedRow>[0] = {}) =>
    ownedRow({ sessionId: ID, host: 'hc', ownedState: 'unobserved', tool: 'codex', toolLink: 'waiting', toolNote: NOTE, harness: 'Codex', status: 'terminal', state: 'other', adoptReadiness: { state: 'free', reasons: [] }, ...over });

  it('shows the tool and the daemon sentence, offers no hand over, mode, YOLO, interrupt or stop, and a Forget that leaves the terminal alone', async () => {
    stubFetch({});
    bar(toolRow());
    expect(document.querySelector('[data-tool-badge="codex"]')).toHaveTextContent('Codex');
    expect(document.querySelector('[data-tool-note]')).toHaveTextContent(/waiting for the first message/);
    expect(document.querySelector('[data-tool-note]')).toHaveTextContent(/not covered by the Claude guardrails plugin/);
    expect(screen.queryByLabelText('Permission mode')).toBeNull();
    expect(screen.queryByRole('button', { name: /Hand over/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Stop|Interrupt|Resume/ })).toBeNull();
    expect(screen.queryByText(/YOLO/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Forget' }));
    const dialog = screen.getByRole('dialog', { name: 'Forget this entry?' });
    expect(dialog).toHaveTextContent(/terminal keeps running/);
    expect(dialog).toHaveTextContent(/Codex/);
  });

  it('a link error is a warning with the reason and the fix (never a guess of the session)', () => {
    stubFetch({});
    bar(toolRow({ toolLink: 'error', toolNote: 'Codex terminal t5: two sessions started in /work. Launch one session at a time in a folder' }));
    expect(document.querySelector('[data-tool-note]')).toHaveTextContent(/two sessions started/);
    expect(document.querySelector('[data-tool-link-error]')).not.toBeNull();
  });

  it('a Claude terminal has no tool badge and no tool note', () => {
    stubFetch({});
    bar(ownedRow({ sessionId: ID, host: 'hc', ownedState: 'unobserved' }));
    expect(document.querySelector('[data-tool-badge]')).toBeNull();
    expect(document.querySelector('[data-tool-note]')).toBeNull();
  });
});
