import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { OwnedListOk, SessionsOk } from '../commons/api.js';
import { unmarkMessage } from '../commons/errorMarks.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

function fresh(scenarioId: string) {
  const found = scenarios.find((candidate) => candidate.id === scenarioId);
  if (found === undefined) {
    throw new Error(`the scenario '${scenarioId}' is missing`);
  }
  return found.create().routes;
}

function request(id: string, body: unknown = undefined): ScenarioRequest {
  return { method: 'POST', path: '', params: { id }, query: new URLSearchParams(''), body };
}

type Table = ReturnType<typeof fresh>;

const rowsOf = async (table: Table) => ((await table[`GET ${BASE}/sessions`]!(request('s'))).body as SessionsOk).sessions;
const dtosOf = async (table: Table) => ((await table[`GET ${BASE}/owned`]!(request('s'))).body as OwnedListOk).sessions;

async function idOf(table: Table, name: string): Promise<string> {
  const found = (await rowsOf(table)).find((candidate) => candidate.displayName === name);
  if (found === undefined) {
    throw new Error(`no row named '${name}'`);
  }
  return found.sessionId;
}

// What the shell fetcher throws for a failed action: the top-level message of the body (a code the page acts on is marked in front of it).
const messageOf = (answer: { body?: unknown }): string => (answer.body as { message: string }).message;
// The page action sends `{ id }` (the placeholder of its URL) in the body too.
const switchTo = (table: Table, id: string, body: object) => table[`POST ${BASE}/owned/:id/switch`]!(request(id, { id, ...body }));

const FREE = 'Switch: free';
const BUSY = 'Switch: busy (asks first)';
const REFUSED = 'Switch: refused';

describe('the "switch-writes" scenario answers the hand-over and moves the session to its new host', () => {
  it('lists a free session, a busy one that asks first and a refused one, all Web sessions', async () => {
    const table = fresh('switch-writes');
    const rows = await rowsOf(table);
    expect(rows.map((candidate) => candidate.displayName)).toEqual([FREE, BUSY, REFUSED]);
    expect(rows.map((candidate) => candidate.host)).toEqual(['stream-json', 'stream-json', 'stream-json']);
    expect(rows.map((candidate) => candidate.adoptReadiness.state)).toEqual(['free', 'busy', 'free']);
  });

  it('free session: to the terminal and back, the row and the daemon record follow, a switch to the host it is on is refused', async () => {
    const table = fresh('switch-writes');
    const id = await idOf(table, FREE);
    const moved = await switchTo(table, id, { target: 'hc', force: false });
    expect(moved.status).toBeUndefined();
    expect(moved.body).toMatchObject({ ok: true, from: 'stream-json', to: 'hc', forced: false, readiness: { state: 'free' }, session: { id, hostKind: 'hc', hcAddress: expect.any(String) } });
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === id)).toMatchObject({ host: 'hc' });
    expect((await dtosOf(table)).find((candidate) => candidate.id === id)).toMatchObject({ hostKind: 'hc' });
    const same = await switchTo(table, id, { target: 'hc' });
    expect(same.status).toBe(409);
    expect(messageOf(same)).toMatch(/\. .+/);
    const back = await switchTo(table, id, { target: 'stream-json' });
    expect(back.body).toMatchObject({ ok: true, from: 'hc', to: 'stream-json', session: { id, hostKind: 'stream-json' } });
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === id)).toMatchObject({ host: 'stream-json' });
  });

  it('busy session: refused with the reasons and the code the page acts on until force is sent, then it moves, said forced', async () => {
    const table = fresh('switch-writes');
    const id = await idOf(table, BUSY);
    const refused = await switchTo(table, id, { target: 'hc', force: false });
    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({ ok: false, error: { code: 'switch-not-ready' } });
    const { text, code } = unmarkMessage(messageOf(refused));
    expect(code).toBe('switch-not-ready');
    expect(text).toContain('A turn is running');
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === id)).toMatchObject({ host: 'stream-json' });
    const forced = await switchTo(table, id, { target: 'hc', force: true });
    expect(forced.body).toMatchObject({ ok: true, forced: true, to: 'hc', session: { id, hostKind: 'hc' } });
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === id)).toMatchObject({ host: 'hc' });
  });

  it('refused row: every hand-over fails with the text of the daemon at the top level and the host does not change', async () => {
    const table = fresh('switch-writes');
    const id = await idOf(table, REFUSED);
    const answer = await switchTo(table, id, { target: 'hc', force: true });
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'daemon-refused' } });
    expect(messageOf(answer)).toMatch(/\. .+/);
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === id)).toMatchObject({ host: 'stream-json' });
  });

  it('a body the route refuses is a 400 with the fix and moves nothing: no target, another host, a force that is not a boolean, a field it does not know; an unknown session is a 404', async () => {
    const table = fresh('switch-writes');
    const id = await idOf(table, FREE);
    for (const body of [{}, { target: 'bg' }, { target: 'hc', force: 'yes' }, { target: 'hc', sudo: true }]) {
      const answer = await switchTo(table, id, body);
      expect(answer.status, JSON.stringify(body)).toBe(400);
      expect(messageOf(answer)).toMatch(/\. .+/);
    }
    expect((await switchTo(table, '00000000-0000-4000-8000-0000000000ff', { target: 'hc' })).status).toBe(404);
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === id)).toMatchObject({ host: 'stream-json' });
  });
});

describe('the "adopt-*" scenarios answer adopt and adopt-kill and replace the external session by a Web session', () => {
  const adopt = (table: Table, id: string, body: object) => table[`POST ${BASE}/owned/:id/adopt`]!(request(id, { id, ...body }));
  const adoptKill = (table: Table, id: string, body: object) => table[`POST ${BASE}/owned/:id/adopt-kill`]!(request(id, { id, ...body }));

  it('adopt (a session in a herdr-core terminal): the row becomes a Web session of the daemon, with the notes; a field the route does not know is refused first', async () => {
    const table = fresh('adopt-hc');
    const [row] = await rowsOf(table);
    if (row === undefined) {
      throw new Error('the scenario lists no session');
    }
    expect(row.launchedBy).toBe('discovered');
    const extra = await adopt(table, row.sessionId, { force: false, sudo: true });
    expect(extra.status).toBe(400);
    expect(messageOf(extra)).toContain("Unknown field(s) in the body: 'sudo'");
    expect((await dtosOf(table)).length).toBe(0);
    const answer = await adopt(table, row.sessionId, { force: false });
    expect(answer.body).toMatchObject({ ok: true, from: 'hc', forced: false, session: { id: row.sessionId, hostKind: 'stream-json' }, notes: expect.any(Array) });
    expect((await rowsOf(table))[0]).toMatchObject({ sessionId: row.sessionId, launchedBy: 'agent-manager', host: 'stream-json' });
    expect((await dtosOf(table)).map((candidate) => candidate.id)).toEqual([row.sessionId]);
  });

  it('adopt a session that cannot be adopted (no conversation): refused with the code, the reason and the fix, and the row stays external', async () => {
    const table = fresh('adopt-no-conversation');
    const [row] = await rowsOf(table);
    const answer = await adopt(table, row!.sessionId, { force: false });
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'adopt-no-conversation' } });
    expect(messageOf(answer)).toMatch(/no message yet.*\. .+/);
    expect((await rowsOf(table))[0]).toMatchObject({ launchedBy: 'discovered' });
    expect(await dtosOf(table)).toEqual([]);
  });

  it('adopt-kill: the typed confirmation must be the short id or the pid (409 otherwise, nothing changes), a missing one is a 400; the right one adopts', async () => {
    const table = fresh('adopt-other-terminal');
    const [row] = await rowsOf(table);
    const id = row!.sessionId;
    const missing = await adoptKill(table, id, { force: false });
    expect(missing.status).toBe(400);
    expect(messageOf(missing)).toContain('confirm');
    const wrong = await adoptKill(table, id, { confirm: 'nope', force: false });
    expect(wrong.status).toBe(409);
    expect(wrong.body).toMatchObject({ ok: false, error: { code: 'adopt-confirm-mismatch' } });
    expect(messageOf(wrong)).toMatch(/\. .+/);
    expect((await rowsOf(table))[0]).toMatchObject({ launchedBy: 'discovered' });
    const done = await adoptKill(table, id, { confirm: '5150', force: false });
    expect(done.body).toMatchObject({ ok: true, from: 'other-terminal', session: { id, hostKind: 'stream-json' } });
    expect((await rowsOf(table))[0]).toMatchObject({ launchedBy: 'agent-manager' });
  });

  it('adopt-kill with the process proof failed: refused with the reason the pid was reused, nothing is ended', async () => {
    const table = fresh('adopt-other-terminal-proof-failed');
    const [row] = await rowsOf(table);
    const answer = await adoptKill(table, row!.sessionId, { confirm: '5150', force: false });
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'adopt-kill-refused' } });
    expect(messageOf(answer)).toContain('the pid was reused');
    expect((await rowsOf(table))[0]).toMatchObject({ launchedBy: 'discovered' });
  });
});
