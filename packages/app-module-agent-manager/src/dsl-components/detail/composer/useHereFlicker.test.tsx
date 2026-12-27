import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplyStatusOk } from '../deps.js';
import { row } from '../deps.js';
import { resetPending } from '../pending.js';
import { Composer } from './Composer.js';
import { resetDrafts } from './draft/draftStore.js';
import { statusFixture } from '#commons/situations/replyStatus.js';
import type { FeedActions } from '../permissions/GuardrailsFeedContext.js';
import { render } from '../permissions/renderWithFeed.js';

// "Use here" made the popover flicker for 1-2 frames (user). The popover must stay mounted, with every row, from the click to the new status.
let current: ReplyStatusOk;
function both(selected: 'socket' | 'hc'): ReplyStatusOk {
  const base = statusFixture();
  const socket = base.transports[0]!;
  const hc = { ...socket, transportId: 'hc', deliveredAs: 'typed' as const, deliveredAsText: 'typed prompt (as the user)' };
  return { ...base, transports: [{ ...socket, selected: selected === 'socket' }, { ...hc, selected: selected === 'hc', isDefault: false }] };
}

// The page's `$actions.setSessionTransport` runner (`$ctx.setSessionTransport`): the module then serves the new status.
const setSessionTransport = vi.fn<FeedActions['setSessionTransport']>(() => {
  current = both('hc');
  return Promise.resolve({ ok: true });
});

beforeEach(() => {
  current = both('socket');
  resetDrafts();
  resetPending();
  sessionStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(current)))),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('Use here', () => {
  it('keeps the popover and its rows mounted until the new status shows', async () => {
    render(<Composer session={row({ displayName: 'billing-owner' })} />, { actions: { setSessionTransport } });
    fireEvent.click(await screen.findByRole('button', { name: 'Transport: socket' }));
    const panel = screen.getByRole('dialog', { name: 'Transport' });
    const hcRow = panel.querySelector('[data-transport="hc"]') as HTMLElement;
    const removed: string[] = [];
    const watcher = new MutationObserver((records) => {
      for (const record of records) {
        record.removedNodes.forEach((node) => {
          if (node === panel || node === hcRow || (node instanceof HTMLElement && node.contains(panel))) {
            removed.push((node as HTMLElement).outerHTML.slice(0, 60));
          }
        });
      }
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    await userEvent.click(hcRow.querySelector('button') as HTMLElement);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Transport: hc' })).toBeInTheDocument());
    watcher.disconnect();
    expect(removed).toEqual([]);
  });
});
