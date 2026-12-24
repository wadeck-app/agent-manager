import { describe, expect, it } from 'vitest';
import { RemoteError, type RemoteReplyPayload, type RemoteReplyRequest, type RemoteTransport, type SessionsListPayload } from '@wadeck-app/agent-manager-core/remote';
import { isSensitiveRequest } from '../commons/routeClasses.js';
import type { RemotePeersOk } from '../commons/remote.js';
import { makeModule } from './testKit.js';

const SESSION = 'aaaaaaaa-1111-4222-8333-444444444444';
const MESSAGE = 'bbbbbbbb-1111-4222-8333-444444444444';

const LIST: SessionsListPayload = {
  schema: 1,
  agentManagerVersion: '2026.12.1',
  generatedAt: 1,
  unreadable: 0,
  sessions: [
    { sessionId: SESSION, name: 'shop', folder: 'shop', status: 'waiting', statusGroup: 'other', alive: true, livenessCheck: 'proc-start' },
    { sessionId: 'cccccccc-1111-4222-8333-444444444444', folder: 'api', status: 'idle', statusGroup: 'idle', alive: false, livenessCheck: 'unknown' },
  ],
};

/** A fake transport: nothing is started, every call is recorded. NEVER the real `machine`. */
function fakeTransport(script: { list?: () => Promise<SessionsListPayload>; reply?: (peer: string, request: RemoteReplyRequest) => Promise<RemoteReplyPayload>; wake?: () => Promise<void>; ask?: () => Promise<{ summary: string }> } = {}) {
  const calls: string[] = [];
  const replies: { peer: string; request: RemoteReplyRequest }[] = [];
  const transport: RemoteTransport = {
    list: (peer) => {
      calls.push(`list ${peer}`);
      return (script.list ?? ((): Promise<SessionsListPayload> => Promise.resolve(LIST)))();
    },
    reply: (peer, request) => {
      calls.push(`reply ${peer}`);
      replies.push({ peer, request });
      return (script.reply ?? ((): Promise<RemoteReplyPayload> => Promise.resolve({ schema: 1, id: request.messageId, sessionId: request.sessionId, state: 'sent', transportId: 'socket', sentAt: 1, duplicate: false })))(peer, request);
    },
    wake: (peer) => {
      calls.push(`wake ${peer}`);
      return (script.wake ?? ((): Promise<void> => Promise.resolve()))();
    },
    askForSet: (peer) => {
      calls.push(`ask ${peer}`);
      return (script.ask ?? ((): Promise<{ summary: string }> => Promise.resolve({ summary: 'set 1a2b: waiting' })))();
    },
  };
  return { transport, calls, replies };
}

function module(transport: RemoteTransport, peers: string[] | 'missing' = ['mac-m2'], clock: () => number = Date.now) {
  return makeModule({ options: { remote: { transport, clock, machineName: 'Yoga 6', peers: () => Promise.resolve({ file: 'cfg/remote-peers.json', exists: peers !== 'missing', peers: peers === 'missing' ? [] : peers }) } } });
}

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('GET /remote/peers', () => {
  it('no remote-peers.json: says so with the file and the example, calls nothing', async () => {
    const { transport, calls } = fakeTransport();
    const answer = await module(transport, 'missing').call('GET', '/remote/peers');
    expect(answer.body).toMatchObject({ ok: true, configured: false, peers: [] });
    expect((answer.body as RemotePeersOk).hint).toContain('remote-peers.json');
    expect((answer.body as RemotePeersOk).hint).toContain('"peers"');
    expect(calls).toEqual([]);
  });

  it('answers at once (checking), starts one refresh, then shows the rows as <machine>/<agent> with the chip and the age', async () => {
    let release: (list: SessionsListPayload) => void = () => undefined;
    const { transport, calls } = fakeTransport({ list: () => new Promise((resolve) => (release = resolve)) });
    let now = 1_000_000;
    const m = module(transport, ['mac-m2'], () => now);
    const first = (await m.call('GET', '/remote/peers')).body as RemotePeersOk;
    expect(first.peers[0]).toMatchObject({ peer: 'mac-m2', chip: { kind: 'checking' }, refreshing: true, rows: [] });
    // A second poll while the first call runs does not start another one.
    await m.call('GET', '/remote/peers');
    expect(calls).toEqual(['list mac-m2']);
    release(LIST);
    await flush();
    now += 12_000;
    const second = (await m.call('GET', '/remote/peers')).body as RemotePeersOk;
    const peer = second.peers[0]!;
    expect(peer.chip).toEqual({ kind: 'ok', text: 'ok, 12 s' });
    expect(peer.rows.map((row) => row.name)).toEqual(['mac-m2/shop', 'mac-m2/api']);
    expect(peer.rows[0]).toMatchObject({ key: `mac-m2:${SESSION}`, state: 'needs-you', livenessProved: true, stale: false });
    expect(peer.rows[1]).toMatchObject({ state: 'ended', livenessProved: false });
    // Inside the 30 s minimum nothing is called again.
    expect(calls).toEqual(['list mac-m2']);
  });

  it.each([
    ['unreachable', 'offline', { wake: true, askForSet: false }],
    ['not-allowed', 'not-allowed', { wake: false, askForSet: true }],
    ['old-version', 'old-version', { wake: false, askForSet: false }],
    ['bad-answer', 'error', { wake: false, askForSet: false }],
  ])('a %s peer: chip %s, the right buttons, the exact fix, and the manifest commands for that peer', async (code, kind, actions) => {
    const { transport } = fakeTransport({ list: () => Promise.reject(new RemoteError(code as 'unreachable', `cause ${code}`, `fix ${code}`)) });
    const m = module(transport);
    await m.call('GET', '/remote/peers');
    await flush();
    const peer = ((await m.call('GET', '/remote/peers')).body as RemotePeersOk).peers[0]!;
    expect(peer.chip.kind).toBe(kind);
    expect(peer.actions).toEqual(actions);
    expect(peer.failure).toMatchObject({ code, message: `cause ${code}`, hint: `fix ${code}` });
    expect(peer.manifestSendCommand).toContain('machine batch-allow mac-m2 --manifest -');
  });

  it('a peer that fails after an answer keeps its rows, greyed (stale) with the age of the last answer', async () => {
    let fail = false;
    const { transport } = fakeTransport({ list: () => (fail ? Promise.reject(new RemoteError('unreachable', 'asleep', 'wake it')) : Promise.resolve(LIST)) });
    let now = 5_000_000;
    const m = module(transport, ['mac-m2'], () => now);
    await m.call('GET', '/remote/peers');
    await flush();
    fail = true;
    now += 31_000;
    await m.call('GET', '/remote/peers');
    await flush();
    const peer = ((await m.call('GET', '/remote/peers')).body as RemotePeersOk).peers[0]!;
    expect(peer).toMatchObject({ stale: true, chip: { kind: 'offline' } });
    expect(peer.chip.text).toContain('last answer 31 s ago');
    expect(peer.rows).toHaveLength(2);
    expect(peer.rows.every((row) => row.stale)).toBe(true);
  });

  it('an unreadable remote-peers.json is an error with its fix, never an empty list', async () => {
    const { transport } = fakeTransport();
    const m = makeModule({ options: { remote: { transport, peers: () => Promise.reject(new RemoteError('invalid-request', 'remote-peers.json is not valid JSON', 'write it as {...}')) } } });
    const answer = await m.call('GET', '/remote/peers');
    expect(answer.status).toBe(400);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'remote-invalid-request', hint: 'write it as {...}' } });
  });
});

describe('POST /remote/:peer/sessions/:sessionId/reply', () => {
  const send = (m: ReturnType<typeof module>, body: unknown = { text: 'hello', messageId: MESSAGE }, path = `/remote/mac-m2/sessions/${SESSION}/reply`) => m.call('POST', path, { body });

  async function listed(transport: RemoteTransport) {
    const m = module(transport);
    await m.call('GET', '/remote/peers');
    await flush();
    return m;
  }

  it('is a PIN route', () => {
    expect(isSensitiveRequest('POST', `/remote/mac-m2/sessions/${SESSION}/reply`)).toBe(true);
    expect(isSensitiveRequest('POST', '/remote/mac-m2/ask-for-set')).toBe(true);
    expect(isSensitiveRequest('POST', '/remote/mac-m2/wake')).toBe(false);
    expect(isSensitiveRequest('GET', '/remote/peers')).toBe(false);
  });

  it('sends through the transport with the origin label and allowWake, and says "not confirmed"', async () => {
    const { transport, replies } = fakeTransport();
    const answer = await send(await listed(transport));
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ ok: true, peer: 'mac-m2', state: 'sent', transportId: 'socket', duplicate: false });
    expect(answer.body.text).toContain('not confirmed');
    expect(replies[0]).toMatchObject({ peer: 'mac-m2', request: { sessionId: SESSION, messageId: MESSAGE, origin: 'remote-yoga-6', text: 'hello', allowWake: true } });
  });

  it('an unreachable peer fails with the cause and the fix, shows on the chip, and the retry with the same id goes through', async () => {
    let down = true;
    const { transport, replies } = fakeTransport({
      reply: (_peer, request) =>
        down
          ? Promise.reject(new RemoteError('unreachable', 'mac-m2 cannot be reached', 'machine wake mac-m2'))
          : Promise.resolve({ schema: 1, id: request.messageId, sessionId: request.sessionId, state: 'sent', transportId: 'socket', sentAt: 1, duplicate: true }),
    });
    const m = await listed(transport);
    const failed = await send(m);
    expect(failed.status).toBe(502);
    expect(failed.body).toMatchObject({ ok: false, error: { code: 'remote-unreachable', hint: 'machine wake mac-m2' }, message: expect.stringContaining('machine wake mac-m2') });
    expect(((await m.call('GET', '/remote/peers')).body as RemotePeersOk).peers[0]!.chip.kind).toBe('offline');
    down = false;
    const retry = await send(m);
    expect(retry.body).toMatchObject({ ok: true, duplicate: true });
    expect(replies.map((entry) => entry.request.messageId)).toEqual([MESSAGE, MESSAGE]);
  });

  it('a not-allowed peer says to ask for the set', async () => {
    const { transport } = fakeTransport({ reply: () => Promise.reject(new RemoteError('not-allowed', 'mac-m2 does not allow this command yet', 'ask for the set')) });
    const answer = await send(await listed(transport));
    expect(answer.status).toBe(403);
    expect(answer.body.error.code).toBe('remote-not-allowed');
  });

  it('refuses before any call: unknown peer, unknown agent, bad body, a text the stdin rule refuses', async () => {
    const { transport, replies } = fakeTransport({ reply: () => Promise.reject(new RemoteError('invalid-request', 'tab', 'replace it')) });
    const m = await listed(transport);
    expect((await send(m, undefined, `/remote/other/sessions/${SESSION}/reply`)).status).toBe(404);
    expect((await send(m, undefined, '/remote/mac-m2/sessions/dddddddd-1111-4222-8333-444444444444/reply')).body.error.code).toBe('remote-unknown-agent');
    expect((await send(m, { text: 'x' })).status).toBe(400);
    expect((await send(m, { text: 'x', messageId: 'not-a-uuid' })).status).toBe(400);
    expect((await send(m, { text: 'x', messageId: MESSAGE, images: [] })).status).toBe(400);
    expect((await send(m, { text: 'a\tb', messageId: MESSAGE })).status).toBe(400);
    expect(replies).toHaveLength(1);
  });

  it('no list yet for that peer: the agent is unknown, nothing is forwarded', async () => {
    const { transport, replies } = fakeTransport();
    const answer = await send(module(transport));
    expect(answer.status).toBe(404);
    expect(replies).toHaveLength(0);
  });
});

describe('wake, ask-for-set, manifest', () => {
  it('wake and ask-for-set call the transport for a configured peer only and lift the 30 s minimum', async () => {
    const { transport, calls } = fakeTransport();
    const m = module(transport);
    await m.call('GET', '/remote/peers');
    await flush();
    expect((await m.call('POST', '/remote/mac-m2/wake')).body).toMatchObject({ ok: true });
    await flush();
    const asked = await m.call('POST', '/remote/mac-m2/ask-for-set');
    expect(asked.body).toMatchObject({ ok: true, summary: 'set 1a2b: waiting' });
    expect(asked.body.text).toContain('machine admin allow-set mac-m2');
    expect(calls.filter((call) => call.startsWith('list'))).toHaveLength(2);
    expect((await m.call('POST', '/remote/not-configured/wake')).status).toBe(404);
    expect((await m.call('POST', '/remote/not-configured/ask-for-set')).status).toBe(404);
    expect(calls.filter((call) => call.startsWith('wake') || call.startsWith('ask'))).toEqual(['wake mac-m2', 'ask mac-m2']);
  });

  it('a failed ask-for-set carries the exact fix', async () => {
    const { transport } = fakeTransport({ ask: () => Promise.reject(new RemoteError('unreachable', 'cannot be reached', 'machine ping mac-m2')) });
    const answer = await module(transport).call('POST', '/remote/mac-m2/ask-for-set');
    expect(answer.status).toBe(502);
    expect(answer.body.message).toContain('machine ping mac-m2');
  });

  it('GET manifest shows the manifest and both commands for that peer', async () => {
    const { transport } = fakeTransport();
    const answer = await module(transport).call('GET', '/remote/mac-m2/manifest');
    expect(answer.body.manifest.entries.map((entry: { id: string }) => entry.id)).toEqual(['sessions-list', 'reply', 'version']);
    expect(answer.body.checkCommand).toBe('agent-manager remote manifest | machine batch-allow mac-m2 --manifest - --check');
  });
});
