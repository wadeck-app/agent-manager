import { descriptionOf, focusByKeyboard, hoverTip, liveTooltip } from '#dsl-components/detail/status/liveTooltip.js';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplyRequest, ReplyStatusOk } from '#dsl-components/detail/deps.js';
import { row } from '#dsl-components/detail/deps.js';
import { resetPending } from '#dsl-components/detail/pending.js';
import { Composer } from '../Composer.js';
import { resetDrafts } from '../draft/draftStore.js';
import { statusFixture } from '#commons/situations/replyStatus.js';
import { render as renderWithFeed } from '#dsl-components/detail/permissions/renderWithFeed.js';
import type { FeedActions, SetDefaultTransport } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';

type Put = { sessionId: string; transportId: string | null };
let puts: Put[];
let status: ReplyStatusOk;
// What the page action answers (the body), or throws (a refusal: the shell fetcher rejects with the message of the route).
let putAnswer: () => unknown;
let replyAnswer: (body: ReplyRequest) => unknown;

// The page's `$actions.setSessionTransport` and `$actions.sendReply` runners (what `$ctx.<name>` is in the real page): the requests of the page are not sent from here.
const setSessionTransport = vi.fn<FeedActions['setSessionTransport']>((body) => {
  puts.push(body);
  return Promise.resolve(putAnswer());
});
const sendReply = vi.fn<FeedActions['sendReply']>(({ sessionId: _session, ...body }) => Promise.resolve(replyAnswer(body)));
const pageActions = { sendReply, setSessionTransport };
const render = (ui: ReactElement) => renderWithFeed(ui, { actions: pageActions });

const json = (body: unknown): Response => new Response(JSON.stringify(body));

/** socket (peer, available, in use) and hc (typed, not available: a dialog blocks the terminal). */
function twoTransports(patch: Partial<ReplyStatusOk> = {}): ReplyStatusOk {
  const base = statusFixture();
  const socket = base.transports[0]!;
  return {
    ...base,
    transports: [
      { ...socket },
      { transportId: 'hc', description: 'types into the terminal through herdr-core', kind: 'direct', probed: true, available: false, reason: 'a dialog is open in its terminal', fix: 'answer it there first', warnings: [], selected: false, isDefault: false, sessionOverride: false, deliveredAs: 'typed', deliveredAsText: 'typed prompt (as the user)', marker: 'none' },
    ],
    ...patch,
  };
}

beforeEach(() => {
  puts = [];
  status = twoTransports();
  putAnswer = () => ({ ok: true });
  setSessionTransport.mockClear();
  replyAnswer = (body) => ({ ok: true, deliveryState: 'sent', deliveryUi: 'delivered', transportId: 'socket', messageId: body.messageId, duplicate: false, auditWarning: '', imagesSaved: 0 });
  resetDrafts();
  resetPending();
  sessionStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(json(status))),
  );
});
afterEach(() => vi.unstubAllGlobals());

const session = row({ displayName: 'billing-owner' });

/** The page's `$actions.setDefaultTransport` runner is `setDefault` (what `$ctx.setDefaultTransport` is in the real page). */
async function openPicker(setDefault?: SetDefaultTransport): Promise<HTMLElement> {
  renderWithFeed(<Composer session={session} />, { actions: pageActions, ...(setDefault === undefined ? {} : { setDefaultTransport: setDefault }) });
  const button = await screen.findByRole('button', { name: 'Transport: socket' });
  fireEvent.click(button);
  return screen.getByRole('dialog', { name: 'Transport' });
}

describe('the transport selector', () => {
  it('one plain row per transport: its name and the actions, no badge, no Details; a cause and a fix only when it does not work', async () => {
    const panel = await openPicker();
    const socket = panel.querySelector('[data-transport="socket"]') as HTMLElement;
    const hc = panel.querySelector('[data-transport="hc"]') as HTMLElement;
    for (const badge of ['In use', 'Default', 'This session', 'Details']) {
      expect(within(panel).queryByText(badge), badge).toBeNull();
    }
    expect(within(panel).queryByRole('button', { name: 'Details' })).toBeNull();
    expect(socket).not.toHaveTextContent('Ready');
    expect(hc).toHaveAttribute('data-available', 'false');
    expect(hc).toHaveTextContent('a dialog is open in its terminal');
    expect(hc).toHaveTextContent('answer it there first');
    for (const line of Array.from(panel.querySelectorAll('li p'))) {
      expect((line.textContent ?? '').length, line.textContent ?? '').toBeLessThanOrEqual(70);
    }
    // An unavailable transport cannot be chosen: no action, the fix is shown instead.
    expect(within(hc).queryByRole('button', { name: 'Use here' })).toBeNull();
    expect(within(hc).queryByRole('button', { name: 'Make default' })).toBeNull();
    // What is in use now cannot be chosen again.
    expect(within(socket).getByRole('button', { name: 'Make default' })).toBeDisabled();
  });

  it('the long texts (how it delivers, the typed warning) are in the tooltip of the name, not on the row', async () => {
    const panel = await openPicker();
    const hc = panel.querySelector('[data-transport="hc"]') as HTMLElement;
    expect(hc).not.toHaveTextContent('Typed prompt, as you');
    expect(hc).not.toHaveTextContent('as if you had written it');
    focusByKeyboard(within(hc).getByText('hc'));
    expect(liveTooltip()).toHaveTextContent('The text is typed into the terminal as if you had written it');
  });

  it('a long server reason is cut to a short cause and a fix with a command gets a copy button', async () => {
    status = twoTransports();
    status.transports[1] = { ...status.transports[1]!, reason: 'the agent-manager daemon cannot be asked: connect ECONNREFUSED 127.0.0.1:47930', fix: 'start it with `agent-manager start --detach`, then try again' };
    const panel = await openPicker();
    const hc = panel.querySelector('[data-transport="hc"]') as HTMLElement;
    expect(hc).toHaveTextContent('the agent-manager daemon cannot be asked');
    expect(hc).not.toHaveTextContent('ECONNREFUSED');
    expect(hc).toHaveTextContent('agent-manager start --detach');
    expect(within(hc).getByRole('button', { name: 'Copy the command to fix hc' })).toBeInTheDocument();
  });

  it('"Use here" and "Make default" run the page actions (no request of their own), then the status is asked again', async () => {
    status = twoTransports();
    status.transports[1] = { ...status.transports[1]!, available: true, reason: 'hc is reachable', fix: '' };
    const setDefault = vi.fn<SetDefaultTransport>(async (body) => ({ ok: true, defaultTransportId: body.transportId }));
    const panel = await openPicker(setDefault);
    const calls = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.length;
    const hc = panel.querySelector('[data-transport="hc"]') as HTMLElement;
    fireEvent.click(within(hc).getByRole('button', { name: 'Use here' }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]).toEqual({ sessionId: session.sessionId, transportId: 'hc' });
    await waitFor(() => expect((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(calls));
    const callsAfterUse = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.length;
    fireEvent.click(within(hc).getByRole('button', { name: 'Make default' }));
    await waitFor(() => expect(setDefault).toHaveBeenCalledWith({ transportId: 'hc' }));
    await waitFor(() => expect((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(callsAfterUse));
    expect(puts).toHaveLength(1);
  });

  it('a default change the page action rejects is written in the popover as the Error says it (the PIN mappings of the shell fetcher included)', async () => {
    status = twoTransports();
    status.transports[1] = { ...status.transports[1]!, available: true, reason: 'reachable', fix: '' };
    const setDefault = vi.fn<SetDefaultTransport>().mockRejectedValue(Object.assign(new Error("'hc' is not a transport. valid ids: socket"), { status: 400 }));
    const panel = await openPicker(setDefault);
    fireEvent.click(within(panel.querySelector('[data-transport="hc"]') as HTMLElement).getByRole('button', { name: 'Make default' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent("'hc' is not a transport. valid ids: socket");
    // Usable again: nothing stays busy after a failure.
    expect(within(panel.querySelector('[data-transport="hc"]') as HTMLElement).getByRole('button', { name: 'Make default' })).toBeEnabled();
  });

  it('an unreadable rejection (a body that was not a text) says so with the status instead of "[object Object]"', async () => {
    status = twoTransports();
    status.transports[1] = { ...status.transports[1]!, available: true, reason: 'reachable', fix: '' };
    const setDefault = vi.fn<SetDefaultTransport>().mockRejectedValue(Object.assign(new Error('[object Object]'), { status: 502 }));
    const panel = await openPicker(setDefault);
    fireEvent.click(within(panel.querySelector('[data-transport="hc"]') as HTMLElement).getByRole('button', { name: 'Make default' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent('The server refused the request (HTTP 502) but its error could not be read');
  });

  it('a page that did not wire the action says how, and sends nothing', async () => {
    status = twoTransports();
    status.transports[1] = { ...status.transports[1]!, available: true, reason: 'reachable', fix: '' };
    const panel = await openPicker();
    fireEvent.click(within(panel.querySelector('[data-transport="hc"]') as HTMLElement).getByRole('button', { name: 'Make default' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent('does not run $actions.setDefaultTransport');
    expect(puts).toHaveLength(0);
  });

  it('"Follow the default" appears only with an override and runs the page action with transportId null', async () => {
    status = twoTransports({ sessionOverrideTransportId: 'socket' });
    status.transports[0] = { ...status.transports[0]!, sessionOverride: true };
    await openPicker();
    fireEvent.click(screen.getByRole('button', { name: 'Follow the default (socket)' }));
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0]).toEqual({ sessionId: session.sessionId, transportId: null });
  });

  // Captured on a real browser (#240): the first "Use here" made the "Follow the default" button appear, the popover grew by 34 px and was drawn one frame at the old anchor (the flicker).
  it('the place of "Follow the default" is always there, so the popover keeps its height when an override appears', async () => {
    const panel = await openPicker();
    const slot = panel.querySelector('[data-follow-default]') as HTMLElement;
    expect(slot).not.toBeNull();
    const button = within(panel).getByRole('button', { name: /Follow the default/ });
    // dsl-ui ButtonAction sets the native disabled attribute, not aria-disabled; toBeDisabled() checks the disabled state
    expect(button).toBeDisabled();
  });

  it('a refused change is written in the popover with its hint', async () => {
    status = twoTransports();
    status.transports[1] = { ...status.transports[1]!, available: true, reason: 'reachable', fix: '' };
    // The shell fetcher rejects with the top-level "message. hint" of the route.
    putAnswer = () => {
      throw Object.assign(new Error("'hc' is not a transport. valid ids: socket"), { status: 400 });
    };
    const panel = await openPicker();
    fireEvent.click(within(panel.querySelector('[data-transport="hc"]') as HTMLElement).getByRole('button', { name: 'Use here' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent("'hc' is not a transport. valid ids: socket");
    // Usable again: nothing stays busy after a failure.
    expect(within(panel.querySelector('[data-transport="hc"]') as HTMLElement).getByRole('button', { name: 'Use here' })).toBeEnabled();
  });

  it('an answer that says it failed ({ ok: false, error }) is written in the popover with its hint', async () => {
    status = twoTransports();
    status.transports[1] = { ...status.transports[1]!, available: true, reason: 'reachable', fix: '' };
    putAnswer = () => ({ ok: false, error: { code: 'registry-unreadable', message: 'The session registry cannot be read', hint: 'fix ~/.claude/sessions' } });
    const panel = await openPicker();
    fireEvent.click(within(panel.querySelector('[data-transport="hc"]') as HTMLElement).getByRole('button', { name: 'Use here' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent('The session registry cannot be read. fix ~/.claude/sessions');
  });

  it('"Use here" the page did not run (another change is still running) says so, and a page that did not wire the action says how', async () => {
    status = twoTransports();
    status.transports[1] = { ...status.transports[1]!, available: true, reason: 'reachable', fix: '' };
    setSessionTransport.mockResolvedValueOnce(undefined);
    const panel = await openPicker();
    const use = (): HTMLElement => within(panel.querySelector('[data-transport="hc"]') as HTMLElement).getByRole('button', { name: 'Use here' });
    fireEvent.click(use());
    expect(await within(panel).findByRole('alert')).toHaveTextContent('The request was not sent: the same action is still running');
    cleanup();
    renderWithFeed(<Composer session={session} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Transport: socket' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Transport' }).querySelector('[data-transport="hc"]') as HTMLElement).getByRole('button', { name: 'Use here' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('does not run $actions.setSessionTransport');
  });

  it('a typed transport in use has NO second cue next to the send button: the transport control below already says it', async () => {
    const typed = twoTransports();
    typed.transports[0] = { ...typed.transports[0]!, selected: false };
    typed.transports[1] = { ...typed.transports[1]!, selected: true, available: true, reason: 'ok', fix: '' };
    status = typed;
    render(<Composer session={session} />);
    const control = await screen.findByRole('button', { name: 'Transport: hc' });
    expect(screen.queryByLabelText('Sends as typed by you')).toBeNull();
    expect(document.querySelector('[data-typed-cue]')).toBeNull();
    // The warning stays where the transport is chosen (tooltip of the control), never as a visible line.
    expect(screen.queryAllByText(/typed into the terminal as if you had written it/).filter((element) => element.closest('[role="tooltip"]') === null)).toEqual([]);
    focusByKeyboard(control);
    expect(liveTooltip()).toHaveTextContent(/typed/);
  });

  it.each([
    ['none', /Sent as typed, with no marker line/],
    ['short', /short marker line \(\[agent-manager-web #id\]\) is added/],
    ['full', /marker line \(\[web reply via agent-manager #id\]\) is added/],
  ] as const)('the Send tooltip says what the replyMarker setting does (%s)', async (marker, expected) => {
    status = statusFixture();
    status.transports[0] = { ...status.transports[0]!, marker };
    render(<Composer session={session} />);
    // The Send button is drawn before the status arrives and may be replaced when it does (the focus is then lost): focus again until the card is open.
    await screen.findByRole('button', { name: 'Send' });
    await waitFor(() => {
      focusByKeyboard(screen.getByRole('button', { name: 'Send' }));
      expect(liveTooltip().textContent).toMatch(expected);
    });
  });

  it('the Send tooltip claims nothing about a marker when the setting could not be read', async () => {
    status = statusFixture();
    status.transports[0] = { ...status.transports[0]!, marker: null };
    render(<Composer session={session} />);
    await screen.findByRole('button', { name: 'Send' });
    await waitFor(() => {
      focusByKeyboard(screen.getByRole('button', { name: 'Send' }));
      expect(liveTooltip().textContent).toMatch(/Enter or Ctrl\+Enter/);
    });
    expect(liveTooltip().textContent).not.toMatch(/marker/i);
  });

  it('no cue for a peer transport', async () => {
    render(<Composer session={session} />);
    await screen.findByRole('button', { name: 'Transport: socket' });
    expect(screen.queryByLabelText('Sends as typed by you')).toBeNull();
  });
});

describe('probing is lazy: every transport is probed only while the menu is open', () => {
  const statusUrls = (): string[] => vi.mocked(fetch).mock.calls.map((call) => String(call[0])).filter((url) => url.includes('/reply/status'));

  it('the plain status asks without probe=all, opening the menu asks with it, closing it goes back', async () => {
    render(<Composer session={session} />);
    const button = await screen.findByRole('button', { name: 'Transport: socket' });
    expect(statusUrls().every((url) => !url.includes('probe=all'))).toBe(true);
    fireEvent.click(button);
    await waitFor(() => expect(statusUrls().some((url) => url.endsWith('/reply/status?probe=all'))).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'Transport: socket' }));
    await waitFor(() => expect(statusUrls().at(-1)).not.toContain('probe=all'));
  });

  it('a transport that was not probed yet says it is being checked instead of "not available"', async () => {
    const base = twoTransports();
    status = { ...base, transports: base.transports.map((transport, index) => (index === 1 ? { ...transport, probed: false } : transport)) };
    const dialog = await openPicker();
    expect(within(dialog).getByText('Checking...')).toBeInTheDocument();
  });
});

describe('reply errors of the terminal transport are shown with their message and hint', () => {
  it.each([
    ['terminal-blocked', 'hc refused: a dialog is open', 'answer the dialog in its terminal first'],
    ['no-terminal', 'no terminal found for this session', 'open it in herdr'],
    ['ambiguous-terminal', 'two terminals match', 'close one of them'],
    ['terminal-gone', 'hc refused: no such terminal', 'the terminal ended; refresh the session list'],
    ['rate-limited', '5 replies were sent in the last 60 s', 'wait about 30 s, then send again'],
    ['text-too-long-for-hc', 'the reply is too long for the command line of hc', 'select the socket transport'],
    ['hc-missing', "the program 'hc' was not found", 'install herdr-core'],
    ['hc-timeout', 'hc did not answer within 10000 ms (send); it was stopped', 'the text may or may not have been typed: look at the terminal'],
  ])('%s', async (code, message, hint) => {
    const user = userEvent.setup();
    replyAnswer = () => ({ ok: false, error: { code, message, hint } });
    render(<Composer session={session} />);
    const box = screen.getByRole('textbox');
    await waitFor(() => expect(box).toBeEnabled());
    await user.type(box, 'hi{Enter}');
    const banner = await screen.findByText(/The message was not sent/);
    expect(banner).toHaveTextContent(message);
    expect(banner).toHaveTextContent(hint);
    expect(box).toHaveValue('hi');
  });
});
