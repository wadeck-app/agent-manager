import { hoverTip, liveTooltip } from '#dsl-components/detail/status/liveTooltip.js';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { statusFixture } from '#commons/situations/replyStatus.js';
import type { FeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { render as renderWithFeed } from '#dsl-components/detail/permissions/renderWithFeed.js';
import type { GroupsApi } from '#dsl-components/lists/common.js';
import { SelectionProvider, useSelection } from '#dsl-components/lists/selection.js';
import { row } from '#commons/situations/sessions.js';
import { agentId } from '#dsl-components/logic/states.js';
import type { BatchRecipientResult, CustomGroupDto } from '#dsl-components/shared.js';
import { BatchAddBypassUrlDialog } from '../bypass/BatchAddBypassUrlDialog.js';
import { SelectedBar } from './SelectedBar.js';
import { ADDRESS_LABEL, TestAddress } from '../testAddress.js';
import type { AgentRow } from '#dsl-components/data/types.js';

const json = (body: unknown, httpStatus = 200): Response => new Response(JSON.stringify(body), { status: httpStatus });

const billing = row({ displayName: 'billing-owner', state: 'idle' });
const docs = row({ displayName: 'docs-writer', state: 'done', pinned: false });
const legacy = row({ displayName: 'legacy-owner', alive: false, state: 'ended' });
const offline = row({ displayName: 'no-socket', state: 'idle' });

let posts: { path: string; body: { ids: string[]; text: string; requestId: string } }[];
let batchAnswer: (body: { ids: string[] }) => unknown;
// When set, the answer of a POST waits for it (a test holds the request to look at the busy state).
let postGate: Promise<void> | undefined;
let statusOf: (id: string) => Response;

// The page's `$actions.sendBatchReply` runner (`$ctx.sendBatchReply`): it records the body, waits for `postGate` and answers `batchAnswer`; a failure throws, as the shell fetcher does.
const sendBatchReply = vi.fn<FeedActions['sendBatchReply']>(async (body) => {
  posts.push({ path: '/sessions/batch/reply', body });
  await postGate;
  return batchAnswer(body);
});
const render = (ui: ReactElement) => renderWithFeed(ui, { actions: { sendBatchReply } });

beforeEach(() => {
  posts = [];
  postGate = undefined;
  batchAnswer = (body) => ({ ok: true, results: body.ids.map((id): BatchRecipientResult => ({ id, name: `name-${id.slice(-4)}`, state: 'sent', reason: '' })), counts: { sent: body.ids.length, queued: 0, refused: 0, 'maybe-sent': 0, failed: 0 } });
  statusOf = (id) => (id === agentId(offline) ? json(statusFixture({ transportAvailable: false })) : json(statusFixture()));
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const id = /sessions\/([^/]+)\/reply\/status/.exec(url)?.[1];
      return Promise.resolve(id === undefined ? json({}, 404) : statusOf(id));
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function Ticks({ rows }: { rows: readonly AgentRow[] }) {
  const selection = useSelection();
  return (
    <div>
      {rows.map((session) => (
        <button key={agentId(session)} type="button" onClick={() => selection?.toggle(agentId(session))}>
          {`tick ${session.displayName}`}
        </button>
      ))}
    </div>
  );
}

function Harness({ rows, groups, onPin = vi.fn(), onSeen = vi.fn() }: { rows: AgentRow[]; groups?: GroupsApi; onPin?: (rows: readonly AgentRow[], pinned: boolean) => void; onSeen?: (rows: readonly AgentRow[]) => void }) {
  return (
    <TestAddress>
      <SelectionProvider existing={new Set(rows.map(agentId))}>
        <Ticks rows={rows} />
        <SelectedBar rows={rows} groups={groups} onPin={onPin} onSeen={onSeen} />
        <BatchAddBypassUrlDialog rows={rows} loading={false} />
      </SelectionProvider>
    </TestAddress>
  );
}

const tick = (...names: string[]): void => {
  for (const name of names) {
    fireEvent.click(screen.getByRole('button', { name: `tick ${name}` }));
  }
};

describe('the batch bar', () => {
  it('is absent with no selection, then says how many are selected and offers the actions', () => {
    render(<Harness rows={[billing, docs]} />);
    expect(screen.queryByRole('toolbar')).toBeNull();
    tick('billing-owner', 'docs-writer');
    const bar = screen.getByRole('toolbar', { name: 'Actions on the selected sessions' });
    expect(within(bar).getByText('2 selected')).toBeInTheDocument();
    for (const name of ['Send a message...', 'Mark as seen', 'Pin', 'Move to group', 'Add bypass', 'Remove bypass']) {
      expect(within(bar).getByRole('button', { name })).toBeInTheDocument();
    }
  });

  it('Add bypass and Remove bypass open their own dialog for the selection, each button with its own name', () => {
    render(<Harness rows={[billing, docs]} />);
    tick('billing-owner', 'docs-writer');
    expect(screen.getByRole('button', { name: 'Add bypass' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Remove bypass' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Add bypass' }));
    expect(screen.getByRole('dialog', { name: 'Add a bypass to 2 sessions' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remove bypass' }));
    expect(screen.getByRole('dialog', { name: 'Remove bypasses from 2 sessions' })).toBeInTheDocument();
  });

  // AGENT-79: the Add bypass dialog is a URL state. The button pushes ONE entry (the sessions as short ids), Back closes it, Forward reopens it with the same sessions.
  it('Add bypass writes the dialog into the address (short ids); Back closes it, Forward reopens it', () => {
    render(<Harness rows={[billing, docs]} />);
    tick('billing-owner', 'docs-writer');
    fireEvent.click(screen.getByRole('button', { name: 'Add bypass' }));
    expect(screen.getByRole('dialog', { name: 'Add a bypass to 2 sessions' })).toBeInTheDocument();
    const params = new URLSearchParams(screen.getByRole('status', { name: ADDRESS_LABEL, hidden: true }).textContent ?? '');
    const tokens = params.get('bypass')?.split('.') ?? [];
    expect(tokens).toHaveLength(2);
    expect(agentId(billing).startsWith(tokens[0] ?? 'x')).toBe(true);
    expect(agentId(docs).startsWith(tokens[1] ?? 'x')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'history back', hidden: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'history forward', hidden: true }));
    expect(screen.getByRole('dialog', { name: 'Add a bypass to 2 sessions' })).toBeInTheDocument();
  });

  it('Mark as seen acts on the finished sessions only, and is off with the reason when none is', () => {
    const onSeen = vi.fn();
    const { unmount } = render(<Harness rows={[billing, docs]} onSeen={onSeen} />);
    tick('billing-owner', 'docs-writer');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as seen' }));
    expect(onSeen).toHaveBeenCalledWith([docs]);
    unmount();
    render(<Harness rows={[billing]} />);
    tick('billing-owner');
    const off = screen.getByRole('button', { name: 'Mark as seen' });
    expect(off).toBeDisabled();
    // A disabled button takes no pointer: the card opens from the Tooltip wrapper around it, and the reason is also its accessible description.
    hoverTip(off);
    expect(liveTooltip().textContent).toContain('nothing to mark');
  });

  it('Pin pins the ones that are not, and becomes Unpin when all are pinned', () => {
    const onPin = vi.fn();
    const pinned = row({ displayName: 'already', pinned: true });
    const { unmount } = render(<Harness rows={[billing, pinned]} onPin={onPin} />);
    tick('billing-owner', 'already');
    fireEvent.click(screen.getByRole('button', { name: 'Pin' }));
    expect(onPin).toHaveBeenCalledWith([billing], true);
    unmount();
    const onUnpin = vi.fn();
    render(<Harness rows={[pinned]} onPin={onUnpin} />);
    tick('already');
    fireEvent.click(screen.getByRole('button', { name: 'Unpin' }));
    expect(onUnpin).toHaveBeenCalledWith([pinned], false);
  });

  it('Move to group moves every selected session with the page API and clears the selection', () => {
    const group: CustomGroupDto = { id: 'g1', name: 'Reviews', color: null, collapsed: false, order: 0, sort: 'manual', bodyColor: null };
    const move = vi.fn();
    const groups = { groups: [group], move, create: vi.fn(), update: vi.fn(), remove: vi.fn(), reorder: vi.fn() } as unknown as GroupsApi;
    render(<Harness rows={[billing, docs]} groups={groups} />);
    tick('billing-owner', 'docs-writer');
    fireEvent.click(screen.getByRole('button', { name: 'Move to group' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Reviews/ }));
    expect(move.mock.calls.map((call) => call.slice(0, 2))).toEqual([
      [agentId(billing), 'g1'],
      [agentId(docs), 'g1'],
    ]);
    expect(screen.queryByRole('toolbar')).toBeNull();
  });
});

describe('the batch send dialog', () => {
  async function open(rows: AgentRow[], names: string[]): Promise<HTMLElement> {
    render(<Harness rows={rows} />);
    tick(...names);
    fireEvent.click(screen.getByRole('button', { name: 'Send a message...' }));
    const dialog = screen.getByRole('dialog');
    await waitFor(() => expect(within(dialog).queryByText('Checking its transport...')).toBeNull());
    return dialog;
  }

  it('lists the recipients with the ones that cannot receive it unticked and skipped with the reason, and previews who gets it', async () => {
    const dialog = await open([billing, legacy, offline], ['billing-owner', 'legacy-owner', 'no-socket']);
    expect(within(dialog).getByRole('checkbox', { name: 'Send to billing-owner' })).toBeChecked();
    const dead = within(dialog).getByRole('checkbox', { name: 'Send to legacy-owner' });
    expect(dead).not.toBeChecked();
    expect(dead).toBeDisabled();
    expect(within(dialog).getByText(/The session is not running/)).toBeInTheDocument();
    expect(within(dialog).getByText(/The socket transport is not available: no token file. Fix: create the token file/)).toBeInTheDocument();
    expect(within(dialog).getByText(/1 will receive it, 2 skipped/)).toBeInTheDocument();
  });

  it('the Send button waits for a text, says why in its tooltip, then sends ONE request with the ticked ids and a request id', async () => {
    const user = userEvent.setup();
    const dialog = await open([billing, docs, legacy], ['billing-owner', 'docs-writer', 'legacy-owner']);
    const send = within(dialog).getByRole('button', { name: 'Send to 2' });
    expect(send).toBeDisabled();
    await user.type(within(dialog).getByRole('textbox', { name: 'Message' }), 'please wrap up');
    expect(send).toBeEnabled();
    await user.click(within(dialog).getByRole('checkbox', { name: 'Send to docs-writer' }));
    await user.click(within(dialog).getByRole('button', { name: 'Send to 1' }));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]?.path).toContain('/sessions/batch/reply');
    expect(posts[0]?.body).toMatchObject({ ids: [agentId(billing)], text: 'please wrap up', requestId: expect.stringMatching(/^b-/) });
  });

  it('shows the answer per recipient and keeps it until closed: sent, refused with the reason, maybe sent with the warning; a copy button', async () => {
    const user = userEvent.setup();
    batchAnswer = (body) => ({
      ok: true,
      results: [
        { id: body.ids[0], name: 'billing-owner', state: 'sent', reason: '' },
        { id: body.ids[1], name: 'docs-writer', state: 'refused', reason: 'The session has ended' },
        { id: body.ids[2], name: 'no-socket', state: 'maybe-sent', reason: 'timeout' },
      ],
      counts: { sent: 1, queued: 0, refused: 1, 'maybe-sent': 1, failed: 0 },
    });
    // Every transport is available here, so the three can be ticked.
    statusOf = () => json(statusFixture());
    const dialog = await open([billing, docs, offline], ['billing-owner', 'docs-writer', 'no-socket']);
    await user.type(within(dialog).getByRole('textbox', { name: 'Message' }), 'hello');
    const sendButton = within(dialog).getAllByRole('button').find((button) => /^Send to \d/.test(button.textContent ?? ''));
    expect(sendButton).toBeDefined();
    await user.click(sendButton as HTMLElement);
    const results = await screen.findByRole('list', { name: 'Results' });
    expect(screen.getByText('1 sent, 1 refused, 1 maybe sent')).toBeInTheDocument();
    expect(within(results).getByText('The session has ended')).toBeInTheDocument();
    expect(screen.getByText(/may have the message/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy the results' })).toBeInTheDocument();
    // Never closed by itself.
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // The retry offers the refused one only, never the maybe-sent one.
    expect(screen.getByRole('button', { name: 'Retry the 1 refused or failed' })).toBeInTheDocument();
  });

  // User feedback 2026-12-06: every button gives feedback. The Retry of the results stays, is busy while the retry runs, and the results do not vanish.
  it('the Retry of the refused ones is busy while the retry runs, the results stay on screen, then the new answer replaces them', async () => {
    const user = userEvent.setup();
    let calls = 0;
    batchAnswer = (body) => {
      calls += 1;
      return {
        ok: true,
        results: body.ids.map((id) => (calls === 1 ? { id, name: 'docs-writer', state: 'refused', reason: 'The session has ended' } : { id, name: 'docs-writer', state: 'sent', reason: '' })),
        counts: { sent: calls === 1 ? 0 : 1, queued: 0, refused: calls === 1 ? 1 : 0, 'maybe-sent': 0, failed: 0 },
      };
    };
    const dialog = await open([docs], ['docs-writer']);
    await user.type(within(dialog).getByRole('textbox', { name: 'Message' }), 'hello');
    await user.click(within(dialog).getByRole('button', { name: 'Send to 1' }));
    const retry = await screen.findByRole('button', { name: 'Retry the 1 refused or failed' });
    let release: () => void = () => undefined;
    postGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await user.click(retry);
    await waitFor(() => expect(screen.getByRole('button', { name: /Retry the 1 refused or failed/ })).toHaveAttribute('aria-busy', 'true'));
    expect(screen.getByRole('list', { name: 'Results' })).toBeInTheDocument();
    release();
    await waitFor(() => expect(screen.getByText('1 sent')).toBeInTheDocument());
  });

  it('a request that fails before an answer is shown with the PIN or network reason and the form stays, so the same request can be sent again', async () => {
    const user = userEvent.setup();
    // The shell fetcher rejects with the message of the route when the PIN dialog is cancelled.
    batchAnswer = () => {
      throw Object.assign(new Error('Sensitive action cancelled. Enter the PIN to send.'), { status: 401 });
    };
    const dialog = await open([billing], ['billing-owner']);
    await user.type(within(dialog).getByRole('textbox', { name: 'Message' }), 'hello');
    await user.click(within(dialog).getByRole('button', { name: 'Send to 1' }));
    expect(await within(dialog).findByText(/Sensitive action cancelled/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Send to 1' })).toBeEnabled();
  });

  it('a send the page did not run (another batch send is still running) says so, keeps the form, and a page that did not wire the action says how', async () => {
    const user = userEvent.setup();
    const dialog = await open([billing], ['billing-owner']);
    sendBatchReply.mockResolvedValueOnce(undefined);
    await user.type(within(dialog).getByRole('textbox', { name: 'Message' }), 'hello');
    await user.click(within(dialog).getByRole('button', { name: 'Send to 1' }));
    expect(await within(dialog).findByText(/The request was not sent: the same action is still running/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Send to 1' })).toBeEnabled();
    expect(within(dialog).getByRole('textbox', { name: 'Message' })).toHaveValue('hello');
  });

  it('a page that did not wire sendBatchReply says how to wire it, and nothing is sent', async () => {
    const user = userEvent.setup();
    renderWithFeed(<Harness rows={[billing]} />);
    tick('billing-owner');
    fireEvent.click(screen.getByRole('button', { name: 'Send a message...' }));
    const dialog = screen.getByRole('dialog');
    await waitFor(() => expect(within(dialog).queryByText('Checking its transport...')).toBeNull());
    await user.type(within(dialog).getByRole('textbox', { name: 'Message' }), 'hello');
    await user.click(within(dialog).getByRole('button', { name: 'Send to 1' }));
    expect(await within(dialog).findByText(/does not run \$actions\.sendBatchReply/)).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it('more than 20 ticked recipients: the Send button is off and the text says how many to untick', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 22 }, (_, i) => row({ displayName: `agent-${i}`, state: 'idle' }));
    const dialog = await open(many, many.map((session) => session.displayName));
    await user.type(within(dialog).getByRole('textbox', { name: 'Message' }), 'hello');
    expect(within(dialog).getAllByText(/at most 20 recipients: untick 2/)[0]).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Send to 22' })).toBeDisabled();
  });
});
