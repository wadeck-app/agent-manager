import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { row } from '../deps.js';
import type { ReplyRequest } from '../deps.js';
import { PRIORITY_VARIANTS, type PriorityVariant } from './priorityVariants.js';
import { resetPending } from '../pending.js';
import { Composer } from './Composer.js';
import { resetDrafts } from './draftStore.js';
import { statusFixture } from './fixtures.js';

let posts: ReplyRequest[];
const json = (body: unknown): Response => new Response(JSON.stringify(body), { status: 200 });

beforeEach(() => {
  posts = [];
  resetDrafts();
  resetPending();
  sessionStorage.clear();
  window.localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as ReplyRequest;
        posts.push(body);
        return Promise.resolve(json({ ok: true, deliveryState: 'sent', deliveryUi: 'delivered', transportId: 'socket', messageId: body.messageId, duplicate: false, auditWarning: '', imagesSaved: 0 }));
      }
      return Promise.resolve(json(statusFixture()));
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function ready(variant: PriorityVariant): Promise<HTMLTextAreaElement> {
  window.localStorage.setItem('ab.send-priority', variant);
  render(<Composer session={row({ displayName: 'billing-owner' })} />);
  const box = screen.getByRole<HTMLTextAreaElement>('textbox');
  await waitFor(() => expect(box).toBeEnabled());
  await waitFor(() => expect(screen.getByRole('button', { name: /Transport/ })).toBeInTheDocument());
  return box;
}

// The segmented line is the current look only: every other variant lives in the row of the field.
const LINE_LESS = PRIORITY_VARIANTS.map((entry) => entry.id).filter((id) => id !== 'current');

describe('send-priority variants (#231)', () => {
  it('the current look keeps the segmented line under the field', async () => {
    await ready('current');
    expect(screen.getByRole('radiogroup', { name: 'When the agent reads the message' })).toBeInTheDocument();
  });

  it.each(LINE_LESS)('%s: no segmented line, the transport is an icon in the field row', async (variant) => {
    await ready(variant);
    expect(screen.queryByRole('radiogroup')).toBeNull();
    const transport = screen.getByRole('button', { name: /Transport/ });
    expect(transport.closest('[data-composer-slot]')).not.toBeNull();
    expect(transport).toHaveTextContent('');
  });

  it('bolt: one click arms, the send button says so, the send interrupts, then it is disarmed', async () => {
    const user = userEvent.setup();
    const box = await ready('bolt');
    const bolt = screen.getByRole('button', { name: 'Interrupt now' });
    expect(bolt).toHaveAttribute('aria-pressed', 'false');
    await user.click(bolt);
    expect(bolt).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Send and interrupt now' })).toBeInTheDocument();
    await user.type(box, 'stop{Enter}');
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ text: 'stop', priority: 'now', confirmNow: true });
    await waitFor(() => expect(bolt).toHaveAttribute('aria-pressed', 'false'));
  });

  it('label: the word flips from "after step" to "interrupt" and back', async () => {
    const user = userEvent.setup();
    await ready('label');
    const label = screen.getByRole('button', { name: 'When the agent reads the message' });
    expect(label).toHaveTextContent('after step');
    await user.click(label);
    expect(label).toHaveTextContent('interrupt');
    await user.click(label);
    expect(label).toHaveTextContent('after step');
  });

  it('pair: the chosen icon is the pressed one', async () => {
    const user = userEvent.setup();
    await ready('pair');
    expect(screen.getByRole('button', { name: 'After current step' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Interrupt now' }));
    expect(screen.getByRole('button', { name: 'Interrupt now' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'After current step' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('split: the menu offers both choices, Interrupt now arms Send', async () => {
    const user = userEvent.setup();
    await ready('split');
    await user.click(screen.getByRole('button', { name: 'When the agent reads the message' }));
    await user.click(await screen.findByRole('menuitemradio', { name: /Interrupt now/ }));
    expect(screen.getByRole('button', { name: 'Send and interrupt now' })).toBeInTheDocument();
  });

  it('shortcut: Enter sends after the current step, Ctrl+Shift+Enter interrupts at once', async () => {
    const user = userEvent.setup();
    const box = await ready('shortcut');
    await user.type(box, 'one{Enter}');
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ priority: 'next' });
    await user.type(box, 'two{Control>}{Shift>}{Enter}{/Shift}{/Control}');
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[1]).toMatchObject({ text: 'two', priority: 'now', confirmNow: true });
  });

  it('every variant but the current one leaves no line under the field when there is no note', async () => {
    await ready('bolt');
    expect(document.querySelector('[data-composer] > div.justify-between')).toBeNull();
  });
});
