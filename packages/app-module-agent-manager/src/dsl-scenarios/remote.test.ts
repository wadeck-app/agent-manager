import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { RemotePeersOk } from '../commons/remote.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';
const SHOP = 'aaaaaaaa-1111-4222-8333-444444444444';

function routes(id: string) {
  const scenario = scenarios.find((candidate) => candidate.id === id);
  if (scenario === undefined) {
    throw new Error(`the scenario '${id}' is missing`);
  }
  return scenario.create().routes;
}

const request = (params: Record<string, string>, body?: unknown): ScenarioRequest => ({ method: 'POST', path: '', params, query: new URLSearchParams(''), body });

async function peers(id: string): Promise<RemotePeersOk> {
  return (await routes(id)[`GET ${BASE}/remote/peers`]!(request({}))).body as RemotePeersOk;
}

describe('the remote scenarios hold the states that cannot be reached for real', () => {
  it('asleep: stale rows kept, the Wake button offered, and a wake that never answers with its fix', async () => {
    const list = await peers('remote-asleep');
    const asleep = list.peers.find((peer) => peer.peer === 'mac-m2')!;
    expect(asleep).toMatchObject({ chip: { kind: 'offline' }, actions: { wake: true }, stale: true });
    expect(asleep.rows.map((row) => row.name)).toEqual(['mac-m2/shop', 'mac-m2/api']);
    const wake = (await routes('remote-asleep')[`POST ${BASE}/remote/:peer/wake`]!(request({ peer: 'mac-m2' }))) as { status: number; body: { message: string } };
    expect(wake.status).toBe(502);
    expect(wake.body.message).toContain('machine wake-info mac-m2');
  });

  it('stale: the list of a failed peer is kept and says the age of its last answer', async () => {
    const peer = (await peers('remote-stale')).peers[0]!;
    expect(peer.chip.text).toContain('last answer 9 min ago');
    expect(peer.rows.every((row) => row.stale)).toBe(true);
  });

  it('in-lists: one online machine with a needs-you, a working and a done agent, one stale machine whose agent is kept, all fresh enough to date', async () => {
    const list = await peers('remote-in-lists');
    expect(list.peers.flatMap((peer) => peer.rows.map((row) => `${row.name}:${row.state}:${row.stale}`))).toEqual(['thinkcentre/shop:needs-you:false', 'thinkcentre/api:working:false', 'thinkcentre/docs:done:false', 'mac-m2/billing:working:true']);
    expect((await peers('remote-selected')).peers).toHaveLength(2);
    expect((await peers('remote-inbox-needs-you')).peers).toHaveLength(2);
  });

  it('not allowed: Ask for access is offered, answers that the owner must approve, and the chip stays', async () => {
    const list = await peers('remote-not-allowed');
    expect(list.peers[0]).toMatchObject({ chip: { kind: 'not-allowed' }, actions: { askForSet: true } });
    const ask = (await routes('remote-not-allowed')[`POST ${BASE}/remote/:peer/ask-for-set`]!(request({ peer: 'mac-m2' }))) as { body: { text: string } };
    expect(ask.body.text).toContain('owner must approve');
    expect(ask.body.text).not.toContain('allow-set');
    expect((await peers('remote-not-allowed')).peers[0]!.chip.kind).toBe('not-allowed');
  });

  it('send-fail: [fail] always fails, [flaky] fails once per message id and the retry of the same id goes through', async () => {
    const reply = routes('remote-send-fail')[`POST ${BASE}/remote/:peer/sessions/:sessionId/reply`]!;
    const send = async (text: string, messageId: string) => (await reply(request({ peer: 'thinkcentre', sessionId: SHOP }, { text, messageId }))) as { status?: number; body: { ok: boolean; duplicate?: boolean; message?: string } };
    expect((await send('x [fail]', 'm1')).status).toBe(502);
    expect((await send('x [fail]', 'm1')).status).toBe(502);
    expect((await send('x [flaky]', 'm2')).status).toBe(502);
    const retry = await send('x [flaky]', 'm2');
    expect(retry.body).toMatchObject({ ok: true, duplicate: true });
    expect((await send('x [flaky]', 'm3')).status).toBe(502);
    expect((await send('plain', 'm4')).body).toMatchObject({ ok: true, duplicate: false });
    expect((await send('x [fail]', 'm1')).body.message).toContain('use the Wake button');
  });

  it('other states and unconfigured: checking, old version, error, an ended agent, and the file to create', async () => {
    const list = await peers('remote-other-states');
    expect(list.peers.map((peer) => peer.chip.kind)).toEqual(['checking', 'old-version', 'error', 'ok']);
    expect(list.peers[3]!.rows[0]).toMatchObject({ state: 'ended' });
    const none = await peers('remote-unconfigured');
    expect(none).toMatchObject({ configured: false, peers: [] });
    expect(none.hint).toContain('remote-peers.json');
  });

  it('every remote scenario also answers the page sources, with one local agent', async () => {
    for (const id of ['remote-asleep', 'remote-stale', 'remote-not-allowed', 'remote-send-fail', 'remote-other-states', 'remote-unconfigured']) {
      const table = routes(id);
      const sessions = (await table[`GET ${BASE}/sessions`]!(request({}))).body as { sessions: { displayName: string }[] };
      expect(sessions.sessions.map((row) => row.displayName)).toEqual(['local-shop']);
    }
  });
});

describe('every scenario of the page answers the remote peers source', () => {
  it('a scenario without a route for it makes the page show "The other machines could not be read" over a state that has nothing to do with machines', () => {
    const missing = scenarios.filter((scenario) => (scenario.pages?.length ?? 0) > 0 && scenario.create().routes[`GET ${BASE}/remote/peers`] === undefined).map((scenario) => scenario.id);
    expect(missing).toEqual([]);
  });
});
