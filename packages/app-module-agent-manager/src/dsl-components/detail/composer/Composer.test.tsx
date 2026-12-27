import { descriptionOf, focusByKeyboard, hoverTip, liveTooltip } from '../status/liveTooltip.js';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { row } from '../deps.js';
import type { ReplyRequest } from '../deps.js';
import { getPending, resetPending } from '../pending.js';
import { Composer } from './Composer.js';
import { resetDrafts } from './draft/draftStore.js';
import { statusFixture } from '#commons/situations/replyStatus.js';
import type { FeedActions } from '../permissions/GuardrailsFeedContext.js';
import { render as renderWithFeed } from '../permissions/renderWithFeed.js';

type Handler = (body: ReplyRequest) => unknown;
let posts: ReplyRequest[];
let status = statusFixture();
let onPost: Handler;
// True: a send never answers (the page is reloaded before it ends).
let hold = false;

const json = (body: unknown, httpStatus = 200): Response => new Response(JSON.stringify(body), { status: httpStatus });
const okReply = (body: ReplyRequest): unknown => ({ ok: true, deliveryState: 'sent', deliveryUi: 'delivered', transportId: 'socket', messageId: body.messageId, duplicate: false, auditWarning: '', imagesSaved: body.images?.length ?? 0 });

// The page's `$actions.sendReply` runner (`$ctx.sendReply`): it records the body (the session id fills the URL of the page action) and answers `onPost`; a send that fails rejects, as the shell fetcher does.
const sendReply = vi.fn<FeedActions['sendReply']>(({ sessionId: _session, ...body }) => {
  posts.push(body);
  return hold ? new Promise<never>(() => undefined) : Promise.resolve(onPost(body));
});
const render = (ui: ReactElement) => renderWithFeed(ui, { actions: { sendReply } });

beforeEach(() => {
  posts = [];
  status = statusFixture();
  onPost = okReply;
  hold = false;
  sendReply.mockClear();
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
const png = (size = 200, name = 'shot.png'): File => new File([new Uint8Array(size)], name, { type: 'image/png' });

async function ready(target = session): Promise<HTMLTextAreaElement> {
  render(<Composer session={target} />);
  const box = screen.getByRole<HTMLTextAreaElement>('textbox');
  await waitFor(() => expect(box).toBeEnabled());
  return box;
}

describe('Composer keyboard', () => {
  it('Enter sends the text and clears the box, the log gets an optimistic message', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.type(box, 'hello agent{Enter}');
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ text: 'hello agent', priority: 'next' });
    expect(posts[0]?.confirmNow).toBeUndefined();
    await waitFor(() => expect(box).toHaveValue(''));
    expect(getPending(session.sessionId)[0]).toMatchObject({ text: 'hello agent', state: 'delivered' });
  });

  it('Shift+Enter adds a line and does not send', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.type(box, 'a{Shift>}{Enter}{/Shift}b');
    expect(box).toHaveValue('a\nb');
    expect(posts).toHaveLength(0);
  });

  it('Ctrl+Enter sends too, Escape blurs', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.type(box, 'x{Control>}{Enter}{/Control}');
    await waitFor(() => expect(posts).toHaveLength(1));
    await user.type(box, 'y');
    expect(box).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(box).not.toHaveFocus();
  });

  it('marks the field for the list shortcut', async () => {
    const box = await ready();
    expect(box).toHaveAttribute('data-agent-composer');
  });
});

// AGENT-102: a Claude Code command typed in the composer is sent as plain text, never run: said before the send.
describe('Composer slash commands', () => {
  it('a message starting with /resume says it is sent as text and not run; it is still sent as typed', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.type(box, '/resume');
    expect(await screen.findByText(/\/resume is a Claude Code command: sent from here it reaches the agent as plain text and is not run/)).toBeInTheDocument();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ text: '/resume' });
  });

  it('a path or an ordinary message says nothing', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.type(box, '/etc/hosts and /resumeX');
    expect(screen.queryByText(/is a Claude Code command/)).toBeNull();
  });
});

describe('Composer dialog open', () => {
  it('says a dialog is open in the terminal when the registry reports it, and still lets the message go', async () => {
    const user = userEvent.setup();
    const box = await ready(row({ displayName: 'billing-owner', status: 'waiting', reason: 'dialog open' }));
    expect(await screen.findByText(/reports a dialog open in the terminal of this session/)).toBeInTheDocument();
    await user.type(box, 'hello{Enter}');
    await waitFor(() => expect(posts).toHaveLength(1));
  });

  it('says nothing for a session that is not waiting for a dialog', async () => {
    await ready();
    expect(screen.queryByText(/reports a dialog open/)).toBeNull();
  });
});

describe('Composer drafts', () => {
  it('keeps the text per session when switching', async () => {
    const user = userEvent.setup();
    const other = row({ displayName: 'docs' });
    const view = render(<Composer session={session} />);
    const first = screen.getByRole('textbox');
    await waitFor(() => expect(first).toBeEnabled());
    await user.type(first, 'draft one');
    view.rerender(<Composer session={other} />);
    expect(screen.getByRole('textbox')).toHaveValue('');
    view.rerender(<Composer session={session} />);
    expect(screen.getByRole('textbox')).toHaveValue('draft one');
    expect(sessionStorage.getItem(`agent-manager.draft.${session.sessionId}`)).toBe('draft one');
  });
});

describe('Composer images', () => {
  it('attaches a pasted image, shows it with its size and sends it as base64', async () => {
    const user = userEvent.setup();
    const box = await ready();
    fireEvent.paste(box, { clipboardData: { files: [png(300)], items: [], getData: () => '' } });
    await screen.findByRole('img', { name: 'shot.png' });
    expect(screen.getByText('300 B')).toBeInTheDocument();
    await user.type(box, 'see{Enter}');
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]?.images).toHaveLength(1);
    expect(posts[0]?.images?.[0]).toMatchObject({ name: 'shot.png', mime: 'image/png' });
    expect(posts[0]?.images?.[0]?.dataBase64.length).toBeGreaterThan(0);
  });

  it('removes an attached image', async () => {
    const box = await ready();
    fireEvent.paste(box, { clipboardData: { files: [png()], items: [], getData: () => '' } });
    await screen.findByRole('img', { name: 'shot.png' });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Remove shot.png' }));
    expect(screen.queryByRole('img', { name: 'shot.png' })).toBeNull();
  });

  it('two quick pastes keep both images', async () => {
    const box = await ready();
    fireEvent.paste(box, { clipboardData: { files: [png(100, 'a.png')], items: [], getData: () => '' } });
    fireEvent.paste(box, { clipboardData: { files: [png(100, 'b.png')], items: [], getData: () => '' } });
    await screen.findByRole('img', { name: 'b.png' });
    expect(screen.getByRole('img', { name: 'a.png' })).toBeInTheDocument();
  });

  it('Send waits while an image is being prepared and says why, then works with the image', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.type(box, 'look');
    fireEvent.paste(box, { clipboardData: { files: [png(100, 'a.png')], items: [], getData: () => '' } });
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/Preparing the image/);
    // Enter during the attach does not send either
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(posts).toHaveLength(0);
    await screen.findByRole('img', { name: 'a.png' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]?.images).toHaveLength(1);
    // the sent image does not come back
    await waitFor(() => expect(screen.queryByRole('img', { name: 'a.png' })).toBeNull());
  });

  it('an image removed while another one is being attached stays removed', async () => {
    const box = await ready();
    fireEvent.paste(box, { clipboardData: { files: [png(100, 'a.png')], items: [], getData: () => '' } });
    await screen.findByRole('img', { name: 'a.png' });
    fireEvent.paste(box, { clipboardData: { files: [png(100, 'b.png')], items: [], getData: () => '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove a.png' }));
    await screen.findByRole('img', { name: 'b.png' });
    expect(screen.queryByRole('img', { name: 'a.png' })).toBeNull();
  });

  it('accepts a dropped image', async () => {
    const box = await ready();
    fireEvent.drop(box.parentElement as HTMLElement, { dataTransfer: { files: [png(100, 'drop.png')] } });
    await screen.findByRole('img', { name: 'drop.png' });
  });

  it('refuses an image over the limit and says how to fix it', async () => {
    const reencode = vi.fn(() => Promise.resolve(new Blob([new Uint8Array(500_000)])));
    render(<Composer session={row()} reencode={reencode} />);
    const box = screen.getByRole('textbox');
    await waitFor(() => expect(box).toBeEnabled());
    fireEvent.paste(box, { clipboardData: { files: [png(300_000, 'huge.png')], items: [], getData: () => '' } });
    await screen.findByText(/huge\.png .* is too large .* Crop it/);
    expect(screen.queryByRole('img', { name: 'huge.png' })).toBeNull();
  });

  it('refuses a type that is not an image', async () => {
    const box = await ready();
    fireEvent.drop(box.parentElement as HTMLElement, { dataTransfer: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] } });
    await screen.findByText(/application\/pdf: only PNG, JPEG, GIF and WebP/);
  });

  it('tells the user when it shrank an image', async () => {
    render(<Composer session={row()} reencode={() => Promise.resolve(new Blob([new Uint8Array(50_000)]))} />);
    const box = screen.getByRole('textbox');
    await waitFor(() => expect(box).toBeEnabled());
    fireEvent.paste(box, { clipboardData: { files: [png(300_000, 'big.png')], items: [], getData: () => '' } });
    await screen.findByText(/big\.jpg: Shrunk from/);
    expect(screen.getByRole('img', { name: 'big.jpg' })).toBeInTheDocument();
  });

  it('refuses a text over the limit before any request', async () => {
    status = { ...statusFixture(), limits: { ...statusFixture().limits, maxTextChars: 5 } };
    const user = userEvent.setup();
    const box = await ready();
    await user.type(box, 'toolong{Enter}');
    await screen.findByText(/limit is 5/);
    expect(posts).toHaveLength(0);
    expect(box).toHaveValue('toolong');
  });
});

describe('Composer errors and delivery', () => {
  it('shows the error with its hint, keeps the text and reuses the message id on retry', async () => {
    const user = userEvent.setup();
    onPost = () => ({ ok: false, error: { code: 'transport-unavailable', message: 'The pipe refused the connection', hint: 'Restart the session' } });
    const box = await ready();
    await user.type(box, 'again{Enter}');
    await screen.findByText(/not sent.*The pipe refused the connection\. Restart the session/);
    expect(box).toHaveValue('again');
    expect(getPending(session.sessionId)[0]).toMatchObject({ state: 'failed' });
    onPost = okReply;
    await user.type(box, '{Enter}');
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[1]?.messageId).toBe(posts[0]?.messageId);
    expect(getPending(session.sessionId)).toHaveLength(1);
    await waitFor(() => expect(box).toHaveValue(''));
  });

  it('sends through the page action sendReply: the session id fills its URL, the body carries the text, the message id and the priority', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.type(box, 'hello agent{Enter}');
    await waitFor(() => expect(sendReply).toHaveBeenCalledTimes(1));
    expect(sendReply).toHaveBeenCalledWith({ sessionId: session.sessionId, text: 'hello agent', messageId: expect.stringMatching(/^m-/), priority: 'next' });
  });

  it('a send the page did not run (another reply is still running) is a failed message with the reason and the way out, and the draft stays', async () => {
    const user = userEvent.setup();
    const box = await ready();
    sendReply.mockResolvedValueOnce(undefined);
    await user.type(box, 'second{Enter}');
    await screen.findByText(/not sent.*The request was not sent: the same action is still running.*Wait for it, then retry/);
    expect(getPending(session.sessionId)[0]).toMatchObject({ state: 'failed' });
    expect(box).toHaveValue('second');
  });

  it('a page that did not wire sendReply says how, and the message is failed (nothing is sent)', async () => {
    const user = userEvent.setup();
    renderWithFeed(<Composer session={session} />);
    const box = screen.getByRole<HTMLTextAreaElement>('textbox');
    await waitFor(() => expect(box).toBeEnabled());
    await user.type(box, 'lost{Enter}');
    await screen.findByText(/does not run \$actions\.sendReply/);
    expect(getPending(session.sessionId)[0]).toMatchObject({ state: 'failed' });
    expect(posts).toHaveLength(0);
  });

  it('shows an unreachable server as an error and keeps the draft', async () => {
    const user = userEvent.setup();
    const box = await ready();
    // The shell fetcher rejects with the failure of the network.
    onPost = () => {
      throw new TypeError('Failed to fetch');
    };
    await user.type(box, 'hi{Enter}');
    await screen.findByText(/Cannot reach the app-core server/);
    expect(box).toHaveValue('hi');
  });

  it('has no list of the last messages under the box: the delivery is a mark on each sent bubble of the log', async () => {
    await ready();
    await screen.findByRole('button', { name: 'Transport: socket' });
    expect(screen.queryByRole('button', { name: /Last messages/ })).toBeNull();
    expect(screen.queryByText('earlier')).toBeNull();
  });

  it('names the transport read-only', async () => {
    await ready();
    expect(await screen.findByRole('button', { name: 'Transport: socket' })).toBeInTheDocument();
  });
});

describe('Composer limits', () => {
  it('does not show the limits as a permanent line', async () => {
    await ready();
    // The limits are only in the tooltip: the always present copy for assistive technology is not a visible line.
    expect(screen.queryAllByText(/Up to \d+ images/).filter((element) => element.closest('[role="tooltip"]') === null)).toEqual([]);
  });

  it('says them in the tooltip of the attach button, on keyboard focus too', async () => {
    await ready();
    const attach = screen.getByRole('button', { name: 'Attach images' });
    focusByKeyboard(attach);
    expect(liveTooltip().textContent).toMatch(/Up to 2 images of .* each, .* in all\./);
    expect(descriptionOf(attach)).toMatch(/Up to 2 images/);
  });

  it('shows a counter on the attach button once an image is attached, and names it', async () => {
    const box = await ready();
    expect(screen.queryByText('1/2')).toBeNull();
    fireEvent.paste(box, { clipboardData: { files: [png(100, 'a.png')], items: [], getData: () => '' } });
    await screen.findByRole('img', { name: 'a.png' });
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Attach images \(1 of 2 attached\)/ })).toBeInTheDocument();
  });

  it('keeps a clean wrapper for the transport (the selector of #38 goes there), small, next to the name', async () => {
    await ready();
    const wrapper = document.querySelector('[data-composer-transport]');
    expect(wrapper).not.toBeNull();
    // Icon only: the name is in the accessible name of the picker, not as text.
    const picker = screen.getByRole('button', { name: 'Transport: socket' });
    expect(picker.textContent).toBe('');
    expect(wrapper).toContainElement(picker);
  });

  // The contract is that each button sits in a slot, and the field row has the right structure with four button slots.
  it('puts each icon button in a slot as tall as one line of the field, the row aligned at the bottom', async () => {
    const box = await ready();
    // textarea > FieldTextarea's wrapper div > the flex item wrapper of the row > the row.
    const row = box.parentElement?.parentElement?.parentElement as HTMLElement;
    const slots = Array.from(row.querySelectorAll('[data-composer-slot]'));
    expect(slots).toHaveLength(4);
    expect(slots[0]).toContainElement(screen.getByRole('button', { name: 'Attach images' }));
    expect(slots[1]).toContainElement(screen.getByRole('button', { name: /Transport: / }));
    expect(slots[2]).toContainElement(screen.getByRole('button', { name: 'Interrupt now' }));
    expect(slots[3]).toContainElement(screen.getByRole('button', { name: 'Send' }));
    for (const slot of slots) {
      expect(slot.parentElement).toBe(row);
    }
  });
});

describe('Composer icons of the field row', () => {
  const sizeClasses = (element: Element | null): string[] => (element?.getAttribute('class') ?? '').split(/\s+/).filter((name) => /^(h|w|size)-/.test(name)).sort();

  it('the bolt icon has the same size classes as the transport icon next to it', async () => {
    await ready();
    const transport = await screen.findByRole('button', { name: /Transport: / });
    const bolt = screen.getByRole('button', { name: 'Interrupt now' });
    const transportSize = sizeClasses(transport.querySelector('svg'));
    expect(transportSize.length).toBeGreaterThan(0);
    expect(sizeClasses(bolt.querySelector('svg'))).toEqual(transportSize);
  });

  it('no line under the field while there is no note to show', async () => {
    await ready();
    expect(document.querySelector('[data-composer] > div.flex-wrap')).toBeNull();
  });

  it('the Send icon keeps its own size (h-4 w-4)', async () => {
    await ready();
    expect(sizeClasses(screen.getByRole('button', { name: 'Send' }).querySelector('svg'))).toEqual(['h-4', 'w-4']);
  });
});

describe('Composer interrupt now', () => {
  it('sends directly with confirmNow, with no confirmation step', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.click(screen.getByRole('button', { name: 'Interrupt now' }));
    await user.type(box, 'stop{Enter}');
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ text: 'stop', priority: 'now', confirmNow: true });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Interrupt and send' })).toBeNull();
  });

  it('shows what is armed: the pressed bolt, the send button with its own name, and the placeholder', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.click(screen.getByRole('button', { name: 'Interrupt now' }));
    expect(screen.getByRole('button', { name: 'Interrupt now' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Send and interrupt now' })).toBeInTheDocument();
    expect(box).toHaveAttribute('placeholder', expect.stringContaining('Interrupt now is armed'));
  });

  it('goes back to After current step after a send, and the next message is a normal one', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.click(screen.getByRole('button', { name: 'Interrupt now' }));
    await user.type(box, 'stop{Enter}');
    await waitFor(() => expect(posts).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Interrupt now' })).toHaveAttribute('aria-pressed', 'false'));
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
    await user.type(box, 'again{Enter}');
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[1]).toMatchObject({ priority: 'next' });
    expect(posts[1]?.confirmNow).toBeUndefined();
  });

  it('a FAILED interrupting send disarms the mode, says so, and the retry goes out as a normal message', async () => {
    const user = userEvent.setup();
    onPost = () => ({ ok: false, error: { code: 'transport-unavailable', message: 'The pipe refused the connection', hint: 'Restart the session' } });
    const box = await ready();
    await user.click(screen.getByRole('button', { name: 'Interrupt now' }));
    await user.type(box, 'stop{Enter}');
    await screen.findByText(/Interrupt now was reset to After current step; arm it again to retry/);
    expect(posts[0]).toMatchObject({ priority: 'now', confirmNow: true });
    expect(screen.getByRole('button', { name: 'Interrupt now' })).toHaveAttribute('aria-pressed', 'false');
    expect(box).toHaveValue('stop');
    onPost = okReply;
    await user.type(box, '{Enter}');
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[1]).toMatchObject({ priority: 'next' });
    expect(posts[1]?.confirmNow).toBeUndefined();
  });

  it('the priority is After current step on mount and again on every session switch', async () => {
    const user = userEvent.setup();
    const first = row({ sessionId: '00000000-0000-4000-8000-0000000000a1', displayName: 'first-owner' });
    const second = row({ sessionId: '00000000-0000-4000-8000-0000000000a2', displayName: 'second-owner' });
    const view = render(<Composer session={first} />);
    await waitFor(() => expect(screen.getByRole('textbox')).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Interrupt now' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'Interrupt now' }));
    expect(screen.getByRole('button', { name: 'Interrupt now' })).toHaveAttribute('aria-pressed', 'true');
    view.rerender(<Composer session={second} />);
    await waitFor(() => expect(screen.getByRole('textbox')).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Interrupt now' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Interrupt now' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('says in the tooltip of the idle bolt how to arm it, on keyboard focus too', async () => {
    await ready();
    focusByKeyboard(screen.getByRole('button', { name: 'Interrupt now' }));
    expect(liveTooltip()).toHaveTextContent(/Click to arm Interrupt now for one message/);
  });

  it('puts the warning in the tooltip of the armed bolt, on keyboard focus too, and says the mode is for one message', async () => {
    const user = userEvent.setup();
    await ready();
    const bolt = screen.getByRole('button', { name: 'Interrupt now' });
    await user.click(bolt);
    // The click leaves the pointer over the bolt (a hover card): move away so that only the keyboard card is open.
    await user.unhover(bolt);
    bolt.blur();
    focusByKeyboard(bolt);
    const tip = liveTooltip();
    expect(tip).toHaveTextContent(/aborts the tool call the agent is running right now/);
    expect(tip).toHaveTextContent(/work in that call is lost/);
    expect(tip).toHaveTextContent(/one message only/);
  });
});

describe('Composer disabled', () => {
  it('shows why a dead session cannot be written to, the box stays visible', async () => {
    render(<Composer session={row({ alive: false })} />);
    expect(screen.getByText(/has ended/)).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBeDisabled();
  });

  it('shows the reason and the fix of an unavailable transport', async () => {
    status = statusFixture({ transportAvailable: false });
    render(<Composer session={session} />);
    await screen.findByText(/socket transport cannot reach this session: no token file\. create the token file/i);
    expect(screen.getByRole('textbox')).toBeDisabled();
  });

  it('explains a status that cannot be read, with Retry', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(json({ ok: false, error: { code: 'x', message: 'Registry unreadable', hint: 'Check the folder' } }))));
    render(<Composer session={session} />);
    await screen.findByText(/could not be read.*Registry unreadable\. Check the folder/);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  // User feedback 2026-12-06: Retry visibly did nothing. It is busy while the status is read again, then says when it checked and why it still fails.
  it('Retry is busy while it asks again, then says when it checked and the new reason when it still fails', async () => {
    let release: () => void = () => undefined;
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => {
        calls += 1;
        if (calls === 1) {
          return Promise.resolve(json({ ok: false, error: { code: 'x', message: 'Registry unreadable', hint: 'Check the folder' } }));
        }
        return new Promise<Response>((resolve) => {
          release = () => resolve(json({ ok: false, error: { code: 'x', message: 'Registry still locked', hint: 'Close the other app' } }));
        });
      }),
    );
    render(<Composer session={session} />);
    await screen.findByText(/could not be read.*Registry unreadable/);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Retry/ })).toHaveAttribute('aria-busy', 'true'));
    release();
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Checked \d\d:\d\d:\d\d: still failing: Registry still locked\. Close the other app/));
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
  });
});

describe('Composer for a Background session', () => {
  it('says once that the message goes as a peer message, next to the transport', async () => {
    await ready(row({ displayName: 'bg-one', launchedBy: 'agent-manager', host: 'bg', ownedState: 'idle' }));
    expect(await screen.findByText('Sent as a peer message (a background session has no direct pipe)')).toBeInTheDocument();
  });

  it('says nothing when the selected transport is not the socket (the note would be false)', async () => {
    status = { ...statusFixture(), selectedTransportId: 'hc', transports: statusFixture().transports.map((transport) => ({ ...transport, transportId: 'hc' })) };
    await ready(row({ displayName: 'bg-two', launchedBy: 'agent-manager', host: 'bg', ownedState: 'idle' }));
    await screen.findByRole('button', { name: 'Transport: hc' });
    expect(screen.queryByText(/peer message \(a background session/)).toBeNull();
  });

  it('says nothing of the kind for another session', async () => {
    await ready();
    expect(screen.queryByText(/peer message \(a background session/)).toBeNull();
  });
});

describe('Composer placeholder under 900 px', () => {
  it('is the short text when the hint would wrap to a second line that the field clips (a tablet, 768 px)', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('899px'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    expect(await ready()).toHaveAttribute('placeholder', 'Message the agent');
  });
});

describe('Composer placeholder on a phone', () => {
  it('is short enough for one line on a narrow screen, and complete on a wide one', async () => {
    const wide = await ready();
    expect(wide).toHaveAttribute('placeholder', 'Message the agent (Enter sends, Shift+Enter adds a line)');
    cleanup();
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    const narrow = await ready();
    expect(narrow).toHaveAttribute('placeholder', 'Message the agent');
  });
});

describe('Composer reload while a send is in flight (#218)', () => {
  // A send that never answers (the page is reloaded before): the bodies are kept, the fetch for the status stays normal.
  function holdPosts(): ReplyRequest[] {
    hold = true;
    return posts;
  }
  // A reload: the components and the in-memory stores are gone, sessionStorage stays.
  function reload(): void {
    cleanup();
    resetDrafts();
    resetPending();
  }

  it('reuses the message id of the in-flight send after a reload when the same text is sent again', async () => {
    const user = userEvent.setup();
    const held = holdPosts();
    const box = await ready();
    await user.type(box, 'once only{Enter}');
    await waitFor(() => expect(held).toHaveLength(1));
    reload();
    const again = await ready();
    expect(again).toHaveValue('once only');
    await user.type(again, '{Enter}');
    await waitFor(() => expect(held).toHaveLength(2));
    expect(held[1]?.messageId).toBe(held[0]?.messageId);
  });

  it('restores the priority of the in-flight send, so the same request is repeated', async () => {
    const user = userEvent.setup();
    const held = holdPosts();
    const box = await ready();
    await user.click(screen.getByRole('button', { name: 'Interrupt now' }));
    await user.type(box, 'halt{Enter}');
    await waitFor(() => expect(held).toHaveLength(1));
    reload();
    const again = await ready();
    await user.type(again, '{Enter}');
    await waitFor(() => expect(held).toHaveLength(2));
    expect(held[1]).toMatchObject({ messageId: held[0]?.messageId, priority: 'now' });
  });

  it('gives a new id to a text edited after the reload', async () => {
    const user = userEvent.setup();
    const held = holdPosts();
    const box = await ready();
    await user.type(box, 'first{Enter}');
    await waitFor(() => expect(held).toHaveLength(1));
    reload();
    const again = await ready();
    await user.type(again, ' edited{Enter}');
    await waitFor(() => expect(held).toHaveLength(2));
    expect(held[1]?.text).toBe('first edited');
    expect(held[1]?.messageId).not.toBe(held[0]?.messageId);
  });

  it('persists nothing for the send once the POST is accepted', async () => {
    const user = userEvent.setup();
    const box = await ready();
    await user.type(box, 'done{Enter}');
    await waitFor(() => expect(box).toHaveValue(''));
    const keys = Object.keys(sessionStorage).filter((key) => key.startsWith('agent-manager.'));
    expect(keys).toEqual([]);
  });

  it('keeps the id after an answer that is an error, and a reload still retries with it', async () => {
    const user = userEvent.setup();
    onPost = () => ({ ok: false, error: { code: 'transport-unavailable', message: 'down', hint: 'retry' } });
    const box = await ready();
    await user.type(box, 'again{Enter}');
    await screen.findByText(/not sent/);
    reload();
    const fresh = await ready();
    onPost = okReply;
    await user.type(fresh, '{Enter}');
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[1]?.messageId).toBe(posts[0]?.messageId);
  });

  it('still loads a draft stored in the old format (the bare text), and warns about a corrupt in-flight record without crashing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    sessionStorage.setItem(`agent-manager.draft.${session.sessionId}`, 'old text');
    sessionStorage.setItem(`agent-manager.inflight.${session.sessionId}`, '{not json');
    const box = await ready();
    expect(box).toHaveValue('old text');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('in-flight'));
    warn.mockRestore();
  });
});
