import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hoverTip, liveTooltip } from '../status/liveTooltip.js';
import { OwnedActionProvider, OWNED_ACTION_TEXT, row, useReportOwnedAction } from '../deps.js';
import type { OwnedAction, ReplyRequest } from '../deps.js';
import { resetPending } from '../pending.js';
import { Composer } from './Composer.js';
import { resetDrafts } from './draft/draftStore.js';
import { statusFixture } from '#commons/situations/replyStatus.js';
import type { FeedActions } from '../permissions/GuardrailsFeedContext.js';
import { render as renderWithFeed } from '../permissions/renderWithFeed.js';

let posts: ReplyRequest[];
let status = statusFixture();
const json = (body: unknown): Response => new Response(JSON.stringify(body), { status: 200 });

// The page's `$actions.sendReply` runner (`$ctx.sendReply`): it records the body and answers as delivered.
const sendReply = vi.fn<FeedActions['sendReply']>(({ sessionId: _session, ...body }) => {
  posts.push(body);
  return Promise.resolve({ ok: true, deliveryState: 'sent', deliveryUi: 'delivered', transportId: 'socket', messageId: body.messageId, duplicate: false, auditWarning: '', imagesSaved: 0 });
});
const render = (ui: ReactElement) => renderWithFeed(ui, { actions: { sendReply } });

beforeEach(() => {
  posts = [];
  status = statusFixture();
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
const SEND = { name: 'Send' };

// The header side of the real page: it reports the action it runs, here driven by the test.
let setAction: (action: OwnedAction | undefined) => void = () => undefined;
function Reporter({ initial }: { initial: OwnedAction | undefined }) {
  const [action, set] = useState(initial);
  setAction = set;
  useReportOwnedAction('test', action);
  return null;
}

async function ready(initial: OwnedAction | undefined) {
  render(
    <OwnedActionProvider>
      <Reporter initial={initial} />
      <Composer session={session} />
    </OwnedActionProvider>,
  );
  const box = screen.getByRole<HTMLTextAreaElement>('textbox');
  await waitFor(() => expect(screen.getByRole('button', { name: /Send/ })).toBeDefined());
  return box;
}

const banner = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-owned-action-banner]');

describe('the banner of an action in flight above the send row', () => {
  it('shows nothing without an action', async () => {
    const box = await ready(undefined);
    await waitFor(() => expect(box).toBeEnabled());
    expect(banner()).toBeNull();
  });

  it('shows nothing and does not fail without a provider', async () => {
    render(<Composer session={session} />);
    const box = screen.getByRole<HTMLTextAreaElement>('textbox');
    await waitFor(() => expect(box).toBeEnabled());
    expect(banner()).toBeNull();
  });

  it.each(['handover-terminal', 'handover-web', 'resume', 'stop', 'interrupt'] as const)('says in words what the %s action does', async (action) => {
    await ready(action);
    expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT[action]);
    expect(banner()).toHaveAttribute('role', 'status');
    // The field of a resume is disabled: only the other actions leave it typable, so only they say the draft stays usable.
    expect(OWNED_ACTION_TEXT[action]).toMatch(action === 'resume' ? /Typing and sending are paused until it is done; what you already typed is kept\.$/ : /Sending is paused until it is done; your draft is kept\.$/);
  });

  it('sits inside the composer, before the row of the field', async () => {
    const box = await ready('stop');
    const composer = document.querySelector('[data-composer]') as HTMLElement;
    expect(composer).toContainElement(banner());
    const order = Array.from(composer.querySelectorAll('*'));
    expect(order.indexOf(banner() as HTMLElement)).toBeLessThan(order.indexOf(box));
  });

  it('disables Send with its reason, and leaves the field enabled and editable', async () => {
    const box = await ready('handover-terminal');
    await waitFor(() => expect(box).toBeEnabled());
    const send = screen.getByRole('button', SEND);
    expect(send).toBeDisabled();
    hoverTip(send);
    expect(liveTooltip().textContent).toContain('A hand-over to Terminal is running');
    const user = userEvent.setup();
    await user.type(box, 'still typing');
    expect(box).toHaveValue('still typing');
    // Enter does not send while the action runs.
    await user.type(box, '{Enter}');
    expect(posts).toHaveLength(0);
    expect(box).toHaveValue('still typing');
  });

  it('keeps attachments usable', async () => {
    await ready('resume');
    expect(screen.getByRole('button', { name: /Attach images/ })).toBeEnabled();
  });

  it('goes away when the action ends: Send is enabled again and the draft is kept', async () => {
    const box = await ready('stop');
    const user = userEvent.setup();
    await user.type(box, 'my draft');
    act(() => setAction(undefined));
    expect(banner()).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', SEND)).toBeEnabled());
    expect(box).toHaveValue('my draft');
    await user.click(screen.getByRole('button', SEND));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ text: 'my draft' });
  });

  it('lets the reason of composerBlock win: a session that cannot receive keeps its own message and a disabled field', async () => {
    status = statusFixture({ sessionAlive: false });
    const box = await ready('resume');
    await waitFor(() => expect(box).toBeDisabled());
    expect(screen.getByRole('button', SEND)).toBeDisabled();
    expect(document.body.textContent).toContain('This session has ended');
    // After the action the block is the only reason left.
    act(() => setAction(undefined));
    expect(banner()).toBeNull();
    expect(box).toBeDisabled();
  });
});

describe('a resume in flight on an ended resumable session', () => {
  const ended = row({ displayName: 'billing-owner', alive: false, ownedState: 'exited' });
  const mount = async (initial: OwnedAction | undefined) => {
    render(
      <OwnedActionProvider>
        <Reporter initial={initial} />
        <Composer session={ended} />
      </OwnedActionProvider>,
    );
    return screen.getByRole<HTMLTextAreaElement>('textbox');
  };
  const advice = 'If the header above offers Resume';

  it('shows the banner only, not the contradictory advice; the field stays disabled', async () => {
    const box = await mount('resume');
    expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT.resume);
    expect(document.body.textContent).not.toContain(advice);
    expect(box).toBeDisabled();
    expect(screen.getByRole('button', SEND)).toBeDisabled();
  });

  it('the placeholder and the banner tell what is true while the field is disabled', async () => {
    const box = await mount('resume');
    expect(box).toHaveAttribute('placeholder', 'Resuming: you can type again when it is done');
    expect(banner()?.textContent).not.toMatch(/your draft is kept/);
    expect(banner()?.textContent).toMatch(/Typing and sending are paused/);
    act(() => setAction(undefined));
    expect(box).toHaveAttribute('placeholder', 'Sending is not possible, see the message above');
  });

  it('shows the advice again when the resume ends (a failure leaves the session ended)', async () => {
    const box = await mount('resume');
    expect(document.body.textContent).not.toContain(advice);
    act(() => setAction(undefined));
    expect(banner()).toBeNull();
    expect(document.body.textContent).toContain(advice);
    expect(box).toBeDisabled();
  });

  it('shows the advice during another action than resume', async () => {
    await mount('stop');
    expect(document.body.textContent).toContain(advice);
  });
});

describe('the oldest source wins when two actions overlap', () => {
  let setFirst: (action: OwnedAction | undefined) => void = () => undefined;
  let setSecond: (action: OwnedAction | undefined) => void = () => undefined;
  function Two() {
    const [first, a] = useState<OwnedAction | undefined>('resume');
    const [second, b] = useState<OwnedAction | undefined>('handover-terminal');
    setFirst = a;
    setSecond = b;
    useReportOwnedAction('first', first);
    useReportOwnedAction('second', second);
    return null;
  }
  const mountTwo = () =>
    render(
      <OwnedActionProvider>
        <Two />
        <Composer session={session} />
      </OwnedActionProvider>,
    );

  it('a source that changes its action keeps its rank: the banner shows its new action, not the other source', () => {
    mountTwo();
    expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT.resume);
    act(() => setFirst('stop'));
    expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT.stop);
    act(() => setFirst(undefined));
    expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT['handover-terminal']);
  });

  it('a source that ended and reports again is the newest', () => {
    mountTwo();
    act(() => setFirst(undefined));
    act(() => setFirst('interrupt'));
    expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT['handover-terminal']);
    act(() => setSecond(undefined));
    expect(banner()).toHaveTextContent(OWNED_ACTION_TEXT.interrupt);
  });
});

describe('Enter while an action runs', () => {
  const pausedNote = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-send-paused]');

  it('says why nothing was sent, only after Enter, and keeps the draft', async () => {
    const box = await ready('stop');
    await waitFor(() => expect(box).toBeEnabled());
    const user = userEvent.setup();
    await user.type(box, 'my draft');
    expect(pausedNote()).toBeNull();
    await user.type(box, '{Enter}');
    expect(pausedNote()).toHaveTextContent('Sending is paused: The session is being stopped');
    expect(pausedNote()).toHaveAttribute('role', 'status');
    expect(box).toHaveValue('my draft');
    expect(posts).toHaveLength(0);
    act(() => setAction(undefined));
    expect(pausedNote()).toBeNull();
  });

  it('does not come back for a later action until Enter is pressed again', async () => {
    const box = await ready('stop');
    await waitFor(() => expect(box).toBeEnabled());
    const user = userEvent.setup();
    await user.type(box, 'x{Enter}');
    expect(pausedNote()).not.toBeNull();
    act(() => setAction(undefined));
    act(() => setAction('interrupt'));
    expect(pausedNote()).toBeNull();
  });
});
