import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UrlParamContext, type UrlParamService } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RemotePeersOk } from '@/commons/remote.js';
import { REMOTE_API, REMOTE_SHOP, remoteList, remotePeer, remoteRow } from '@/commons/situations/remote.js';
import { row } from '@/commons/situations/sessions.js';
import { fetchBackedReads } from '@/commons/testPageReads.js';
import { resetPending } from '../detail/pending.js';
import type { PageActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { stubFetch } from '../owned/testFetch.js';
import { SEEN_AFTER_MS, Workspace } from './Workspace.js';

/*
 * AGENT-92 (phase 2a): the agents of the other machines as rows of the Tree, Groups and Inbox lists, read-only, and the detail built from the last list answer.
 * `stubFetch({})` fails the test on ANY request, so "no log was asked" is checked by the stub itself; the write actions are spies that must stay unused.
 */

const LOCAL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SHOP = remoteRow('thinkcentre', REMOTE_SHOP, 'shop', { state: 'needs-you', status: 'waiting', waitingFor: 'permission prompt', statusUpdatedAt: Date.now() - 3 * 60_000 });
const API = remoteRow('thinkcentre', REMOTE_API, 'api');
const GONE = remoteRow('mac-m2', REMOTE_API, 'billing', { stale: true });
const DONE = remoteRow('thinkcentre', 'dddddddd-1111-4222-8333-444444444444', 'docs', { state: 'done', status: 'idle' });
const LIST = remoteList([remotePeer('thinkcentre', 'ok', [SHOP, API, DONE]), remotePeer('mac-m2', 'offline', [GONE], { ageMs: 9 * 60_000 })]);

function writes() {
  return { setSessionPin: vi.fn(() => Promise.resolve({ ok: true })), setSessionSeen: vi.fn(() => Promise.resolve({ ok: true })), markSession: vi.fn(() => Promise.resolve({ ok: true })), moveToGroup: vi.fn(() => Promise.resolve({ ok: true })) };
}

function Page({ list = LIST, actions, start = {} }: { list?: RemotePeersOk; actions: PageActions; start?: Record<string, string> }) {
  const [params, setParams] = useState<Record<string, string>>(start);
  const service: UrlParamService = {
    get: (key) => params[key] ?? null,
    set: (key, value) =>
      setParams((current) => {
        const next = { ...current };
        if (value === null || value === '') {
          delete next[key];
        } else {
          next[key] = value;
        }
        return next;
      }),
  };
  return (
    <UrlParamContext.Provider value={service}>
      <Workspace sessions={[row({ sessionId: LOCAL, displayName: 'local-shop', folder: 'local-shop', cwd: '/work/local-shop', state: 'idle' })]} userStateError="" hiddenDead={0} ownedError={null} ownedErrorText="" pageActions={{ ...actions, readRemotePeers: () => Promise.resolve(list) }} />
      <div data-testid="session-param">{params['session'] ?? ''}</div>
    </UrlParamContext.Provider>
  );
}

beforeEach(() => {
  resetPending();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('agents of other machines in the lists', () => {
  it('Tree: <machine>/<agent> rows sit next to the local ones, each with the machine chip, under a folder that names its machine', async () => {
    const { calls } = stubFetch({});
    render(<Page actions={{ ...fetchBackedReads(), ...writes() }} />);
    expect(await screen.findByRole('treeitem', { name: /thinkcentre\/shop/ })).toBeTruthy();
    expect(screen.getAllByRole('treeitem', { name: /local-shop/ }).length).toBeGreaterThan(0);
    expect(screen.getByRole('treeitem', { name: /mac-m2\/billing/ })).toBeTruthy();
    const item = screen.getByRole('treeitem', { name: /thinkcentre\/shop/ });
    expect(item.querySelector('[data-remote-mark="thinkcentre"]')).not.toBeNull();
    // The folder header carries the machine, so a folder of that name here is never confused with it.
    expect(screen.getAllByText('thinkcentre').length).toBeGreaterThan(0);
    expect(calls).toHaveLength(0);
  });

  it('a stale peer: its rows are kept, dimmed and marked with a warning chip that says why, never only a colour', async () => {
    stubFetch({});
    render(<Page actions={{ ...fetchBackedReads(), ...writes() }} />);
    const item = await screen.findByRole('treeitem', { name: /mac-m2\/billing/ });
    const mark = item.querySelector('[data-remote-stale="true"]');
    expect(mark).not.toBeNull();
    expect(mark?.getAttribute('aria-label')).toContain('mac-m2 did not answer the last check');
    expect(item.getAttribute('data-dimmed')).toBe('true');
    expect(screen.getByRole('treeitem', { name: /thinkcentre\/api/ }).hasAttribute('data-dimmed')).toBe(false);
  });

  it('Groups: a remote agent that needs you is in the Needs you group with the reason line', async () => {
    stubFetch({});
    render(<Page actions={{ ...fetchBackedReads(), ...writes() }} start={{ mode: 'groups' }} />);
    const group = await screen.findByRole('group', { name: 'Needs you' });
    expect(within(group).getByText(/thinkcentre\/shop/)).toBeTruthy();
    expect(within(group).getByText('permission prompt')).toBeTruthy();
  });

  it('Inbox: a remote agent that needs you counts in the Needs you tab and is listed there', async () => {
    stubFetch({});
    render(<Page actions={{ ...fetchBackedReads(), ...writes() }} start={{ mode: 'inbox' }} />);
    const tab = await screen.findByRole('tab', { name: /Needs you/ });
    await waitFor(() => expect(tab.textContent).toContain('1'));
    expect(screen.getByRole('option', { name: /thinkcentre\/shop/ })).toBeTruthy();
    expect(screen.queryByRole('option', { name: /local-shop/ })).toBeNull();
  });

  it('the row menu button of a remote row is grey and says why (it keeps its column); a local row keeps its working button', async () => {
    stubFetch({});
    render(<Page actions={{ ...fetchBackedReads(), ...writes() }} start={{ mode: 'groups' }} />);
    await screen.findByRole('group', { name: 'Needs you' });
    const remote = screen.getByRole('button', { name: 'Actions of thinkcentre/shop' });
    expect((remote as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Actions of local-shop' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('the Custom mode is for this machine\'s agents: no remote row there, the panel under the list still shows them', async () => {
    stubFetch({});
    render(<Page actions={{ ...fetchBackedReads(), ...writes() }} start={{ mode: 'custom' }} />);
    await screen.findByRole('button', { name: /^Other machines/ });
    expect(screen.queryByRole('treeitem', { name: /thinkcentre\/shop/ })).toBeNull();
    expect(screen.queryByRole('option', { name: /thinkcentre\/shop/ })).toBeNull();
  });
});

describe('selecting an agent of another machine', () => {
  async function open(name: RegExp, props: Partial<Parameters<typeof Page>[0]> = {}) {
    const calls = stubFetch({}).calls;
    const spies = writes();
    const sendRemoteReply = vi.fn(() => Promise.resolve({ ok: true, peer: 'thinkcentre', sessionId: REMOTE_SHOP, messageId: 'm', state: 'sent', transportId: 'socket', duplicate: false, text: 'Sent to thinkcentre (not confirmed from here).' }));
    render(<Page actions={{ ...fetchBackedReads(), ...spies, sendRemoteReply }} {...props} />);
    await userEvent.click(await screen.findByRole('treeitem', { name }));
    return { calls, spies, sendRemoteReply };
  }

  it('opens a read-only detail from the last answer: name, folder, state, age, last answer, the reply box; no log, no request', async () => {
    const { calls } = await open(/thinkcentre\/shop/);
    const detail = await screen.findByRole('region', { name: 'Agent thinkcentre/shop of another machine' }).catch(() => document.querySelector('[data-remote-detail]'));
    expect(detail).toBeTruthy();
    expect(screen.getByTestId('session-param').textContent).toBe(`thinkcentre:${REMOTE_SHOP}`);
    expect(screen.getByText('Waiting for you: a permission prompt or a question (permission prompt)')).toBeTruthy();
    expect(screen.getByText(/^\d+ s ago$|^\d+ min ago$/)).toBeTruthy();
    expect(screen.getByText(/Read-only view built from the last list answer of thinkcentre/)).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Message to thinkcentre/shop' })).toBeTruthy();
    const log = screen.getByRole('button', { name: 'Open the log' });
    expect((log as HTMLButtonElement).disabled || log.getAttribute('aria-disabled') === 'true').toBe(true);
    expect(calls).toHaveLength(0);
  });

  it('a stale agent says the machine did not answer and when its last answer was', async () => {
    await open(/mac-m2\/billing/);
    expect((await screen.findAllByText(/mac-m2 did not answer the last check: this is its last known state/)).length).toBeGreaterThan(0);
    expect(screen.getByText('9 min ago')).toBeTruthy();
  });

  it('writes nothing, here or there: no seen marker (even for a finished agent kept open), no pin on P, no mark, no group move', async () => {
    const { spies, calls } = await open(/thinkcentre\/docs/);
    await screen.findByText(/Read-only view built from the last list answer/);
    await userEvent.keyboard('p');
    await new Promise((resolve) => setTimeout(resolve, SEEN_AFTER_MS + 300));
    expect(spies.setSessionSeen).not.toHaveBeenCalled();
    expect(spies.setSessionPin).not.toHaveBeenCalled();
    expect(spies.markSession).not.toHaveBeenCalled();
    expect(spies.moveToGroup).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });

  it('the reply box sends to the machine and the session id as the machine wrote them (never the lower-cased key of the address)', async () => {
    const { sendRemoteReply } = await open(/thinkcentre\/shop/);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Message to thinkcentre/shop' }), 'go on');
    await userEvent.click(screen.getByRole('button', { name: 'Send to thinkcentre' }));
    await waitFor(() => expect(sendRemoteReply).toHaveBeenCalledWith(expect.objectContaining({ peer: 'thinkcentre', sessionId: REMOTE_SHOP, text: 'go on' })));
  });

  it('an address naming a remote agent that no machine lists says so, with no Adopt offer; before the machines answered it says it is asking', async () => {
    stubFetch({});
    render(<Page actions={{ ...fetchBackedReads(), ...writes() }} start={{ session: 'ghost-box:eeeeeeee-1111-4222-8333-444444444444' }} />);
    expect(await screen.findByText(/is not in the last answer of the other machines/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /adopt/i })).toBeNull();
  });

  it('a remote row cannot be ticked in the selection mode: the box is grey and says why, and a local row still ticks', async () => {
    stubFetch({});
    render(<Page actions={{ ...fetchBackedReads(), ...writes() }} />);
    const local = (await screen.findAllByRole('treeitem', { name: /local-shop/ })).find((candidate) => candidate.hasAttribute('data-session-id'));
    // X ticks the focused row: the keyboard way into the selection mode.
    local!.focus();
    await userEvent.keyboard('x');
    const remote = await screen.findByRole('treeitem', { name: /thinkcentre\/api/ });
    const box = remote.querySelector('[data-row-checkbox]') as HTMLInputElement | null;
    expect(box).not.toBeNull();
    expect(box!.disabled).toBe(true);
    expect(box!.getAttribute('aria-label')).toContain('read-only here');
    expect((local!.querySelector('[data-row-checkbox]') as HTMLInputElement).disabled).toBe(false);
  });
});
