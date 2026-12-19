import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { LogOk, OwnedListOk, SessionsOk } from '../commons/api.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

function fresh() {
  const found = scenarios.find((candidate) => candidate.id === 'launch-writes');
  if (found === undefined) {
    throw new Error("the scenario 'launch-writes' is missing");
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

// What the shell fetcher throws for a failed action: the top-level message of the body.
const messageOf = (answer: { body?: unknown }): string => (answer.body as { message: string }).message;
const launch = (table: Table, body: unknown) => table[`POST ${BASE}/owned/launch`]!(request('', body));
const fork = (table: Table, body: unknown) => table[`POST ${BASE}/owned/fork`]!(request('', body));

const SOURCE = 'Launch: source (fork, thread)';
const REFUSED = 'Launch: refused source (every fork fails)';

describe('the "launch-writes" scenario answers launch and fork (also the thread) and adds the sessions they start', () => {
  it('lists the source row and the row whose fork is refused', async () => {
    expect((await rowsOf(fresh())).map((candidate) => candidate.displayName)).toEqual([SOURCE, REFUSED]);
  });

  it('launch: the new Web session is in the list and in the daemon record, with the folder, name, model and mode of the body', async () => {
    const table = fresh();
    const answer = await launch(table, { hostKind: 'stream-json', cwd: '/work/billing', name: 'Billing', model: 'haiku', permissionMode: 'plan' });
    expect(answer.status).toBeUndefined();
    const session = (answer.body as { ok: true; session: { id: string } }).session;
    expect(answer.body).toMatchObject({ ok: true, session: { hostKind: 'stream-json', cwd: '/work/billing', name: 'Billing', model: 'haiku', permissionMode: 'plan', status: 'live' } });
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === session.id)).toMatchObject({ displayName: 'Billing', alive: true, host: 'stream-json' });
    expect((await dtosOf(table)).map((candidate) => candidate.id)).toContain(session.id);
    // A second launch is another session.
    const second = (await launch(table, { hostKind: 'stream-json', cwd: '/work/billing' })).body as { session: { id: string } };
    expect(second.session.id).not.toBe(session.id);
  });

  it('launch refused (the folder the mock daemon refuses): the text is at the top level with its fix, and nothing is added', async () => {
    const table = fresh();
    const before = (await rowsOf(table)).length;
    const answer = await launch(table, { hostKind: 'stream-json', cwd: '/work/refused' });
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'daemon-refused', message: expect.any(String), hint: expect.any(String) } });
    expect(messageOf(answer)).toMatch(/refused.*\. .+/);
    expect((await rowsOf(table)).length).toBe(before);
    expect((await dtosOf(table)).length).toBe(before);
  });

  it('launch without a folder or with a field the route does not know: 400 with the fix, nothing is added', async () => {
    const table = fresh();
    const before = (await rowsOf(table)).length;
    const noFolder = await launch(table, { hostKind: 'stream-json' });
    expect(noFolder.status).toBe(400);
    expect(messageOf(noFolder)).toContain('cwd');
    const unknown = await launch(table, { hostKind: 'stream-json', cwd: '/work/shop', sudo: true });
    expect(unknown.status).toBe(400);
    expect(messageOf(unknown)).toContain("Unknown field(s) in the body: 'sudo'");
    expect((await rowsOf(table)).length).toBe(before);
  });

  it('fork: a new Web session named "fork of <source>" in the folder of the source, with the model and mode of its record said as inherited', async () => {
    const table = fresh();
    const source = await idOf(table, SOURCE);
    const answer = await fork(table, { sourceSessionId: source });
    expect(answer.body).toMatchObject({ ok: true, session: { name: `fork of ${SOURCE}`, cwd: '/work/shop', hostKind: 'stream-json' }, inherited: { model: 'claude-sonnet-5-5', permissionMode: 'default' } });
    const id = (answer.body as { session: { id: string } }).session.id;
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === id)).toMatchObject({ alive: true });
    // A name and a model of the body win, and are not "inherited".
    const named = await fork(table, { sourceSessionId: source, name: 'Try it', model: 'haiku' });
    expect(named.body).toMatchObject({ ok: true, session: { name: 'Try it', model: 'haiku' }, inherited: { permissionMode: 'default' } });
    expect((named.body as { inherited: object }).inherited).not.toHaveProperty('model');
  });

  it('thread: the name is "thread of <source>", an unknown message is refused (404) and the fourth live thread of one source is refused (409)', async () => {
    const table = fresh();
    const source = await idOf(table, SOURCE);
    const log = (await table[`GET ${BASE}/sessions/:id/log`]!(request(source))).body as LogOk;
    const anchor = log.entries.find((entry) => entry.kind === 'user-prompt');
    if (anchor === undefined || !('uuid' in anchor)) {
      throw new Error('the source row has no message to start a thread from');
    }
    const first = await fork(table, { sourceSessionId: source, atMessageId: anchor.uuid, atMessageQuote: 'Review the migration plan' });
    expect(first.body).toMatchObject({ ok: true, session: { name: `thread of ${SOURCE}` } });
    const unknown = await fork(table, { sourceSessionId: source, atMessageId: 'no-such-message' });
    expect(unknown.status).toBe(404);
    expect(unknown.body).toMatchObject({ error: { code: 'fork-anchor-not-found' } });
    await fork(table, { sourceSessionId: source, atMessageId: anchor.uuid });
    await fork(table, { sourceSessionId: source, atMessageId: anchor.uuid });
    const fourth = await fork(table, { sourceSessionId: source, atMessageId: anchor.uuid });
    expect(fourth.status).toBe(409);
    expect(fourth.body).toMatchObject({ ok: false, error: { code: 'too-many-threads' } });
    expect(messageOf(fourth)).toMatch(/\. .+/);
    // The three live threads and the source: nothing from the refusals.
    expect((await dtosOf(table)).filter((candidate) => (candidate.name ?? '').startsWith('thread of'))).toHaveLength(3);
  });

  it('fork refused: an unknown source is a 404, the refused row a 409 with the daemon text at the top level, a body field the route does not know a 400; nothing is added', async () => {
    const table = fresh();
    const before = (await rowsOf(table)).length;
    const unknown = await fork(table, { sourceSessionId: '00000000-0000-4000-8000-0000000000ff' });
    expect(unknown.status).toBe(404);
    expect(messageOf(unknown)).toMatch(/\. .+/);
    const refused = await fork(table, { sourceSessionId: await idOf(table, REFUSED) });
    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({ ok: false, error: { code: 'daemon-refused' } });
    expect(messageOf(refused)).toMatch(/\. .+/);
    const extra = await fork(table, { sourceSessionId: await idOf(table, SOURCE), cwd: '/elsewhere' });
    expect(extra.status).toBe(400);
    expect(messageOf(extra)).toContain("Unknown field(s) in the body: 'cwd'");
    expect((await rowsOf(table)).length).toBe(before);
  });
});
