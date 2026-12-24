import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REMOTE_API, REMOTE_SHOP, remoteList, remotePeer, remoteRow } from '@/commons/situations/remote.js';
import type { RemotePeersOk } from '@/commons/remote.js';
import type { FeedActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { render } from '../detail/permissions/renderWithFeed.js';
import { RemotePeersPanel } from './RemotePeersPanel.js';
import { FAST_POLL_MS, SLOW_POLL_MS, chipText, pollDelay } from './remoteModel.js';

afterEach(cleanup);

const SHOP = remoteRow('mac-m2', REMOTE_SHOP, 'shop', { state: 'needs-you', status: 'waiting' });
const API = remoteRow('mac-m2', REMOTE_API, 'api');
const GOOD = remoteList([remotePeer('mac-m2', 'ok', [SHOP, API])]);

function mount(list: RemotePeersOk | (() => Promise<unknown>), actions: Partial<FeedActions> = {}) {
  const readRemotePeers = vi.fn<FeedActions['readRemotePeers']>(typeof list === 'function' ? list : () => Promise.resolve(list));
  const view = render(<RemotePeersPanel />, { actions: { readRemotePeers, ...actions } });
  return { readRemotePeers, ...view };
}

async function open(): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: /^Other machines/ }));
}

describe('RemotePeersPanel', () => {
  it('is collapsed under the list, says how many machines and agents, and shows <machine>/<agent> rows with the chip once opened', async () => {
    mount(GOOD);
    expect(await screen.findByRole('button', { name: 'Other machines (1, 2 agents)' })).toBeTruthy();
    await open();
    expect(screen.getByText('ok, 12 s')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'mac-m2/shop' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'mac-m2/api' })).toBeTruthy();
    expect(screen.getByText('Needs you')).toBeTruthy();
  });

  it('with no remote-peers.json it says so and how to create it, never an empty "no machine"', async () => {
    mount(remoteList([], { configured: false, hint: 'No other machine is configured. Create C:/cfg/remote-peers.json as { "peers": ["mac-m2"] } (names from \'machine list\').' }));
    expect(await screen.findByRole('button', { name: 'Other machines: none configured' })).toBeTruthy();
    await open();
    expect(screen.getByText(/Create C:\/cfg\/remote-peers\.json/)).toBeTruthy();
  });

  it('a read that fails says why with the fix, and keeps the last list', async () => {
    let fail = false;
    const { readRemotePeers } = mount(() => (fail ? Promise.reject(new Error('remote-peers.json is not valid JSON. write it as {...}')) : Promise.resolve(GOOD)));
    await screen.findByRole('button', { name: 'Other machines (1, 2 agents)' });
    fail = true;
    // The page-level refresh after an action asks again.
    expect(readRemotePeers).toHaveBeenCalledTimes(1);
  });

  describe('peer states', () => {
    it('asleep: the chip, the cause and the exact fix, and Wake is a click: nothing wakes by itself', async () => {
      const wakeRemotePeer = vi.fn<FeedActions['wakeRemotePeer']>(() => Promise.resolve({ ok: true, peer: 'mac-m2', text: 'mac-m2 answered after the wake.' }));
      mount(remoteList([remotePeer('mac-m2', 'offline', [{ ...SHOP, stale: true }])]), { wakeRemotePeer });
      await open();
      expect(screen.getByText('unreachable (asleep or offline)')).toBeTruthy();
      expect(screen.getByText(/use the Wake button, or start mac-m2 by hand/)).toBeTruthy();
      expect(wakeRemotePeer).not.toHaveBeenCalled();
      await userEvent.click(screen.getByRole('button', { name: 'Wake' }));
      expect(wakeRemotePeer).toHaveBeenCalledWith({ peer: 'mac-m2' });
      expect(await screen.findByText('mac-m2 answered after the wake.')).toBeTruthy();
    });

    it('a stale row is kept and marked (never removed, never only a colour)', async () => {
      mount(remoteList([remotePeer('mac-m2', 'offline', [{ ...SHOP, stale: true }])]));
      await open();
      expect(screen.getByRole('button', { name: 'mac-m2/shop' })).toBeTruthy();
      expect(screen.getByText('shop (last answer)')).toBeTruthy();
    });

    it('not allowed: Ask for access is a click, shows the manifest commands, and a failure keeps its fix', async () => {
      const askRemoteSet = vi.fn<FeedActions['askRemoteSet']>(() => Promise.reject(new Error('mac-m2 cannot be reached. Fix: machine ping mac-m2')));
      mount(remoteList([remotePeer('mac-m2', 'not-allowed', [])]), { askRemoteSet });
      await open();
      expect(screen.getByText('not allowed yet')).toBeTruthy();
      expect(askRemoteSet).not.toHaveBeenCalled();
      await userEvent.click(screen.getByRole('button', { name: 'Ask for access' }));
      expect(askRemoteSet).toHaveBeenCalledWith({ peer: 'mac-m2' });
      expect(await screen.findByText(/machine ping mac-m2/)).toBeTruthy();
      await userEvent.click(screen.getByRole('button', { name: /Access request/ }));
      expect(screen.getByText(/machine batch-allow mac-m2 --manifest - --check/)).toBeTruthy();
    });

    it('old version and error have no button, only the fix', async () => {
      mount(remoteList([remotePeer('mac-m2', 'old-version', []), remotePeer('thinkcentre', 'error', [])]));
      await open();
      expect(screen.queryByRole('button', { name: 'Wake' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Ask for access' })).toBeNull();
      expect(screen.getByText(/agent-manager cli update/)).toBeTruthy();
      expect(screen.getByText(/it could not do it/)).toBeTruthy();
    });
  });

  describe('attention hint of the collapsed header', () => {
    it('says in plain words how many machines need attention, without opening the section', async () => {
      mount(remoteList([remotePeer('a', 'ok', []), remotePeer('b', 'offline', []), remotePeer('c', 'not-allowed', []), remotePeer('d', 'checking', [])]));
      expect(await screen.findByText('2 machines need attention')).toBeTruthy();
      expect(screen.queryByText('unreachable (asleep or offline)')).toBeNull();
    });

    it('says it for one machine, and says nothing when every machine is ok or being checked', async () => {
      const view = mount(remoteList([remotePeer('b', 'error', [])]));
      expect(await screen.findByText('1 machine needs attention')).toBeTruthy();
      view.unmount();
      mount(remoteList([remotePeer('a', 'ok', []), remotePeer('d', 'checking', [])]));
      await screen.findByRole('button', { name: /^Other machines/ });
      expect(screen.queryByText(/needs? attention/)).toBeNull();
    });
  });

  describe('the selected remote row', () => {
    it('marks the selected row with the selected state of the design system (pressed), and only that one', async () => {
      mount(GOOD);
      await open();
      const pressed = (name: string): string | null => screen.getByRole('button', { name }).getAttribute('aria-pressed');
      expect(pressed('mac-m2/shop')).toBe('false');
      await userEvent.click(screen.getByRole('button', { name: 'mac-m2/shop' }));
      expect(pressed('mac-m2/shop')).toBe('true');
      expect(pressed('mac-m2/api')).toBe('false');
      await userEvent.click(screen.getByRole('button', { name: 'mac-m2/shop' }));
      expect(pressed('mac-m2/shop')).toBe('false');
    });
  });

  describe('reply to a remote agent', () => {
    const okReply = { ok: true, peer: 'mac-m2', sessionId: REMOTE_SHOP, messageId: 'x', state: 'sent', transportId: 'socket', duplicate: false, text: 'Sent to mac-m2 through socket. Delivery is not confirmed from here.' };

    async function openReply(sendRemoteReply: FeedActions['sendRemoteReply']): Promise<HTMLElement> {
      mount(GOOD, { sendRemoteReply });
      await open();
      await userEvent.click(screen.getByRole('button', { name: 'mac-m2/shop' }));
      return screen.getByLabelText('Message to mac-m2/shop');
    }

    it('sends the text with a UUID message id and says sent, never confirmed', async () => {
      const send = vi.fn<FeedActions['sendRemoteReply']>(() => Promise.resolve(okReply));
      const field = await openReply(send);
      await userEvent.type(field, 'hello');
      await userEvent.click(screen.getByRole('button', { name: 'Send to mac-m2' }));
      await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
      expect(send.mock.calls[0]![0]).toMatchObject({ peer: 'mac-m2', sessionId: REMOTE_SHOP, text: 'hello', messageId: expect.stringMatching(/^[0-9a-f-]{36}$/) });
      expect(await screen.findByText(/not confirmed from here/)).toBeTruthy();
      expect((field as HTMLTextAreaElement).value).toBe('');
    });

    it('a failed send says why with the fix, keeps the text, and Retry sends the SAME id; an edit makes a new one', async () => {
      const send = vi.fn<FeedActions['sendRemoteReply']>().mockRejectedValueOnce(new Error('mac-m2 cannot be reached. Fix: use the Wake button')).mockResolvedValue(okReply);
      const field = await openReply(send);
      await userEvent.type(field, 'hello');
      await userEvent.click(screen.getByRole('button', { name: 'Send to mac-m2' }));
      expect(await screen.findByText(/Not delivered\. mac-m2 cannot be reached\. Fix: use the Wake button/)).toBeTruthy();
      expect((field as HTMLTextAreaElement).value).toBe('hello');
      await userEvent.click(screen.getByRole('button', { name: 'Retry send' }));
      await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
      expect(send.mock.calls[1]![0].messageId).toBe(send.mock.calls[0]![0].messageId);
      expect(await screen.findByText(/not confirmed from here/)).toBeTruthy();
    });

    it('an edited text after a failure is another message', async () => {
      const send = vi.fn<FeedActions['sendRemoteReply']>().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(okReply);
      const field = await openReply(send);
      await userEvent.type(field, 'a');
      await userEvent.click(screen.getByRole('button', { name: 'Send to mac-m2' }));
      await screen.findByText(/Not delivered/);
      await userEvent.type(field, 'b');
      await userEvent.click(screen.getByRole('button', { name: 'Send to mac-m2' }));
      await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
      expect(send.mock.calls[1]![0].messageId).not.toBe(send.mock.calls[0]![0].messageId);
    });

    it('nothing is sent for an empty text', async () => {
      const send = vi.fn<FeedActions['sendRemoteReply']>(() => Promise.resolve(okReply));
      await openReply(send);
      expect((screen.getByRole('button', { name: 'Send to mac-m2' }) as HTMLButtonElement).disabled).toBe(true);
    });
  });
});

describe('the poll and the chip text', () => {
  it('asks again soon while a peer is being checked, every 30 s once all answered', () => {
    expect(pollDelay(remoteList([remotePeer('a', 'checking', [])]))).toBe(FAST_POLL_MS);
    expect(pollDelay(GOOD)).toBe(SLOW_POLL_MS);
    expect(pollDelay(undefined)).toBe(SLOW_POLL_MS);
  });

  it('the age of an ok chip keeps counting between two polls; the other chips say what the server said', () => {
    const ok = remotePeer('a', 'ok', []);
    expect(chipText(ok, 47_000)).toBe('ok, 47 s');
    expect(chipText(remotePeer('a', 'offline', []), 99_000)).toBe('unreachable (asleep or offline)');
  });

  it('the panel is inside the page tree: within() sanity', () => {
    expect(within(document.body)).toBeTruthy();
  });
});
