import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { BatchReplyOk, ReplyStatusOk, SessionsOk } from '../commons/api.js';
import type { BatchGrantsOk, BatchRevokeOk, SessionGrantsDto } from '../commons/guardrails.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

function fresh() {
  const found = scenarios.find((candidate) => candidate.id === 'batch-writes');
  if (found === undefined) {
    throw new Error("the scenario 'batch-writes' is missing");
  }
  return found.create().routes;
}

function request(id: string, body: unknown = undefined): ScenarioRequest {
  return { method: 'POST', path: '', params: { id }, query: new URLSearchParams(''), body };
}

type Table = ReturnType<typeof fresh>;

const NAMES = { alpha: 'Batch: alpha', beta: 'Batch: beta (queued)', gamma: 'Batch: gamma (refuses)', delta: 'Batch: delta (fails)', epsilon: 'Batch: epsilon (PIN expired)', zeta: 'Batch: zeta (module restarted)' };

async function idsOf(table: Table): Promise<Record<keyof typeof NAMES, string>> {
  const sessions = ((await table[`GET ${BASE}/sessions`]!(request('s'))).body as SessionsOk).sessions;
  const idOf = (name: string): string => {
    const found = sessions.find((candidate) => candidate.displayName === name);
    if (found === undefined) {
      throw new Error(`no row named '${name}'; rows: ${sessions.map((candidate) => candidate.displayName).join(' | ')}`);
    }
    return found.sessionId;
  };
  return { alpha: idOf(NAMES.alpha), beta: idOf(NAMES.beta), gamma: idOf(NAMES.gamma), delta: idOf(NAMES.delta), epsilon: idOf(NAMES.epsilon), zeta: idOf(NAMES.zeta) };
}

const messagesOf = async (table: Table, id: string) => ((await table[`GET ${BASE}/sessions/:id/reply/status`]!(request(id))).body as ReplyStatusOk).messages;
const grantsOf = async (table: Table, id: string) => ((await table[`GET ${BASE}/guardrails/sessions/:id/grants`]!(request(id))).body as SessionGrantsDto).grants;
// What the shell fetcher throws for a failed action: the top-level message of the body.
const messageOf = (answer: { body?: unknown }): string => (answer.body as { message: string }).message;

const REPLY = `POST ${BASE}/sessions/batch/reply`;
const GRANTS = `POST ${BASE}/guardrails/batch/grants`;
const REVOKE = `POST ${BASE}/guardrails/batch/revoke`;

describe('the "batch-writes" scenario answers the batch send, add and remove of bypasses, per session, and changes the data they write', () => {
  it('lists one row per case, each with one bypass the grants route lists', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    for (const id of Object.values(ids)) {
      expect(await grantsOf(table, id)).toHaveLength(1);
    }
  });

  it('send: every recipient has its own answer (sent, queued, refused, failed) in the order asked, and only the delivered messages reach the status of their session', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const answer = await table[REPLY]!(request('s', { ids: [ids.alpha, ids.beta, ids.gamma, ids.delta], text: 'Please rebase', requestId: 'b-1' }));
    const body = answer.body as BatchReplyOk;
    expect(body.ok).toBe(true);
    expect(body.results.map((result) => [result.name, result.state])).toEqual([
      [NAMES.alpha, 'sent'],
      [NAMES.beta, 'queued'],
      [NAMES.gamma, 'refused'],
      [NAMES.delta, 'failed'],
    ]);
    expect(body.results.filter((result) => result.state === 'refused' || result.state === 'failed').every((result) => result.reason !== '')).toBe(true);
    expect(body.counts).toEqual({ sent: 1, queued: 1, refused: 1, 'maybe-sent': 0, failed: 1 });
    expect((await messagesOf(table, ids.alpha)).map((message) => message.text)).toEqual(['Please rebase']);
    expect((await messagesOf(table, ids.beta)).map((message) => message.text)).toEqual(['Please rebase']);
    expect(await messagesOf(table, ids.gamma)).toEqual([]);
    expect(await messagesOf(table, ids.delta)).toEqual([]);
  });

  it('send: the same requestId again messages nobody twice (a retry is safe), a new one does', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const first = await table[REPLY]!(request('s', { ids: [ids.alpha], text: 'once', requestId: 'b-2' }));
    const again = await table[REPLY]!(request('s', { ids: [ids.alpha], text: 'once', requestId: 'b-2' }));
    expect((again.body as BatchReplyOk).results).toEqual((first.body as BatchReplyOk).results);
    expect(await messagesOf(table, ids.alpha)).toHaveLength(1);
    await table[REPLY]!(request('s', { ids: [ids.alpha], text: 'once', requestId: 'b-3' }));
    expect(await messagesOf(table, ids.alpha)).toHaveLength(2);
  });

  it('send: a body the real route refuses is refused with the top-level message and hint, and nothing is sent', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const extra = await table[REPLY]!(request('s', { ids: [ids.alpha], text: 'x', requestId: 'b-4', images: [] }));
    expect(extra.status).toBe(400);
    expect(messageOf(extra)).toContain("'images'");
    const empty = await table[REPLY]!(request('s', { ids: [], text: 'x', requestId: 'b-5' }));
    expect(empty.status).toBe(400);
    expect(messageOf(empty)).toContain('ids');
    expect(await messagesOf(table, ids.alpha)).toEqual([]);
  });

  it('send: a batch with the "PIN expired" session is refused as a whole ({ ok: false, error } and the top-level message), and nobody is messaged', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const answer = await table[REPLY]!(request('s', { ids: [ids.alpha, ids.epsilon], text: 'x', requestId: 'b-6' }));
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'pin-expired', message: expect.any(String), hint: expect.any(String) } });
    expect(messageOf(answer)).toContain('PIN');
    expect(await messagesOf(table, ids.alpha)).toEqual([]);
  });

  it('a session of the "module restarted" kind is refused with the csrf-invalid code at EVERY try (the stale state is held), on all three routes, and nothing is granted or sent', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    for (const [route, body] of [
      [REPLY, { ids: [ids.alpha, ids.zeta], text: 'x', requestId: 'z-1' }],
      [GRANTS, { requestId: 'z-2', categories: ['kill'], mode: '10m', rationale: 'stop the stuck servers', sessions: [ids.alpha, ids.zeta] }],
      [REVOKE, { requestId: 'z-3', items: [{ sessionId: ids.zeta, grantId: 'x' }] }],
    ] as const) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const answer = await table[route]!(request('s', body));
        expect(answer.status).toBe(403);
        expect(answer.body).toMatchObject({ ok: false, error: { code: 'csrf-invalid' } });
        expect(messageOf(answer)).toMatch(/^\[csrf-invalid\] /);
      }
    }
    expect(await messagesOf(table, ids.alpha)).toEqual([]);
    expect(await grantsOf(table, ids.alpha)).toHaveLength(1);
  });

  it('add: every session has its own answer, the granted ones have the new bypass in their grants, the same requestId grants nothing twice', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const sessions = [ids.alpha, ids.beta, ids.gamma, ids.delta];
    const body = { requestId: 'g-1', categories: ['kill'], mode: '10m', rationale: 'stop the stuck servers', sessions };
    const answer = (await table[GRANTS]!(request('s', body))).body as BatchGrantsOk;
    expect(answer).toMatchObject({ ok: true, requestId: 'g-1', categories: ['kill'], mode: '10m', replayed: false });
    expect(answer.results.map((result) => [result.name, result.status])).toEqual([
      [NAMES.alpha, 'granted'],
      [NAMES.beta, 'granted'],
      [NAMES.gamma, 'refused'],
      [NAMES.delta, 'failed'],
    ]);
    expect(answer.counts).toEqual({ granted: 2, refused: 1, failed: 1, 'not-attempted': 0 });
    expect((await grantsOf(table, ids.alpha)).map((grant) => grant.category)).toEqual(['rm', 'kill']);
    expect((await grantsOf(table, ids.gamma)).map((grant) => grant.category)).toEqual(['kill']);
    const replay = (await table[GRANTS]!(request('s', body))).body as BatchGrantsOk;
    expect(replay.replayed).toBe(true);
    expect(replay.results).toEqual(answer.results);
    expect(await grantsOf(table, ids.alpha)).toHaveLength(2);
  });

  it('add: several categories give one result per session and category, session by session, and each granted pair is in the grants of its session', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const answer = (await table[GRANTS]!(request('s', { requestId: 'g-5', categories: ['kill', 'git-commit-push'], mode: '10m', rationale: 'x', sessions: [ids.alpha, ids.gamma] }))).body as BatchGrantsOk;
    expect(answer.results.map((result) => [result.name, result.category, result.status])).toEqual([
      [NAMES.alpha, 'kill', 'granted'],
      [NAMES.alpha, 'git-commit-push', 'granted'],
      [NAMES.gamma, 'kill', 'refused'],
      [NAMES.gamma, 'git-commit-push', 'refused'],
    ]);
    expect(answer.counts).toEqual({ granted: 2, refused: 2, failed: 0, 'not-attempted': 0 });
    expect((await grantsOf(table, ids.alpha)).map((grant) => grant.category)).toEqual(['rm', 'kill', 'git-commit-push']);
  });

  it('add: more bypasses than 60 (21 sessions x 3 categories = 63) are refused and write nothing', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const sessions = Array.from({ length: 21 }, (_, index) => '00000000-0000-4000-8000-0000000009' + String(index).padStart(2, '0'));
    const answer = await table[GRANTS]!(request('s', { requestId: 'g-6', categories: ['kill', 'rm', 'git-commit-push'], mode: '10m', rationale: 'x', sessions }));
    expect(answer.status).toBe(400);
    expect(await grantsOf(table, ids.alpha)).toHaveLength(1);
  });

  it('add: an unknown field, a category no bypass can lift and the "PIN expired" session are refused with the top-level message, and nothing is granted', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const good = { requestId: 'g-2', categories: ['rm'], mode: 'once', rationale: 'clean the build folder', sessions: [ids.alpha] };
    const extra = await table[GRANTS]!(request('s', { ...good, folder: '/work/shop' }));
    expect(extra.status).toBe(400);
    expect(messageOf(extra)).toContain("'folder'");
    const hardcoded = await table[GRANTS]!(request('s', { ...good, requestId: 'g-3', categories: ['secrets'] }));
    expect(hardcoded.status).toBe(400);
    expect(messageOf(hardcoded)).toContain('distinct categories');
    const expired = await table[GRANTS]!(request('s', { ...good, requestId: 'g-4', sessions: [ids.alpha, ids.epsilon] }));
    expect(expired.body).toMatchObject({ ok: false, error: { code: 'pin-expired' } });
    expect(await grantsOf(table, ids.alpha)).toHaveLength(1);
  });

  it('remove: every item has its own answer, the revoked bypasses leave the grants route, the same requestId revokes nothing twice', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const grantOf = async (id: string) => (await grantsOf(table, id))[0]!.id;
    const items = [
      { sessionId: ids.alpha, grantId: await grantOf(ids.alpha) },
      { sessionId: ids.beta, grantId: await grantOf(ids.beta) },
      { sessionId: ids.gamma, grantId: await grantOf(ids.gamma) },
      { sessionId: ids.delta, grantId: await grantOf(ids.delta) },
    ];
    const answer = (await table[REVOKE]!(request('s', { requestId: 'v-1', items }))).body as BatchRevokeOk;
    expect(answer).toMatchObject({ ok: true, requestId: 'v-1', replayed: false });
    expect(answer.results.map((result) => [result.name, result.status])).toEqual([
      [NAMES.alpha, 'revoked'],
      [NAMES.beta, 'revoked'],
      [NAMES.gamma, 'refused'],
      [NAMES.delta, 'failed'],
    ]);
    expect(answer.counts).toEqual({ revoked: 2, refused: 1, failed: 1 });
    expect(await grantsOf(table, ids.alpha)).toEqual([]);
    expect(await grantsOf(table, ids.beta)).toEqual([]);
    expect(await grantsOf(table, ids.gamma)).toHaveLength(1);
    const replay = (await table[REVOKE]!(request('s', { requestId: 'v-1', items }))).body as BatchRevokeOk;
    expect(replay).toMatchObject({ replayed: true, results: answer.results });
  });

  it('remove: an unknown field and the "PIN expired" session are refused with the top-level message, and nothing is revoked', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const items = [{ sessionId: ids.alpha, grantId: (await grantsOf(table, ids.alpha))[0]!.id }];
    const extra = await table[REVOKE]!(request('s', { requestId: 'v-2', items, all: true }));
    expect(extra.status).toBe(400);
    expect(messageOf(extra)).toContain("'all'");
    const expired = await table[REVOKE]!(request('s', { requestId: 'v-3', items: [...items, { sessionId: ids.epsilon, grantId: (await grantsOf(table, ids.epsilon))[0]!.id }] }));
    expect(expired.body).toMatchObject({ ok: false, error: { code: 'pin-expired' } });
    expect(await grantsOf(table, ids.alpha)).toHaveLength(1);
  });
});

describe('the "batch-writes" scenario holds the busy state of the batch Add bypass on a reason with [hold]', () => {
  it('a reason containing [hold] makes the batch grant answer after an hour', async () => {
    const table = fresh();
    const ids = await idsOf(table);
    const held = await table[GRANTS]!(request('s', { requestId: 'h-1', categories: ['rm'], mode: '10m', rationale: 'x [hold]', sessions: [ids.alpha] }));
    expect(held.delayMs).toBeGreaterThanOrEqual(60 * 60_000);
    const normal = await table[GRANTS]!(request('s', { requestId: 'h-2', categories: ['rm'], mode: '10m', rationale: 'x', sessions: [ids.alpha] }));
    expect(normal.delayMs).toBeLessThan(5000);
  });
});
