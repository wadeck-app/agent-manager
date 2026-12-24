import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { SessionsOk } from '../commons/api.js';
import type { GrantsAddedDto, GrantRevokedDto, GuardrailsOverviewDto, SessionGrantsDto } from '../commons/guardrails.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

function fresh() {
  const found = scenarios.find((candidate) => candidate.id === 'bypass-writes');
  if (found === undefined) {
    throw new Error("the scenario 'bypass-writes' is missing");
  }
  return found.create().routes;
}

function request(id: string, body: unknown = undefined): ScenarioRequest {
  return { method: 'POST', path: '', params: { id }, query: new URLSearchParams(''), body };
}

type Table = ReturnType<typeof fresh>;

async function idOf(table: Table, name: string): Promise<string> {
  const sessions = ((await table[`GET ${BASE}/sessions`]!(request('s'))).body as SessionsOk).sessions;
  const found = sessions.find((candidate) => candidate.displayName === name);
  if (found === undefined) {
    throw new Error(`no row named '${name}'`);
  }
  return found.sessionId;
}

const grantsOf = async (table: Table, id: string) => ((await table[`GET ${BASE}/guardrails/sessions/:id/grants`]!(request(id))).body as SessionGrantsDto).grants;
const overviewOf = async (table: Table) => (await table[`GET ${BASE}/guardrails/overview`]!(request('s'))).body as GuardrailsOverviewDto;
const messageOf = (answer: { body?: unknown }): string => (answer.body as { message: string }).message;

describe('the "bypass-writes" scenario answers add and revoke and changes the bypasses they write', () => {
  it('"Bypass: writes" starts with one rm bypass that the grants route and the overview both list, and the rules offer the categories a bypass can lift', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: writes');
    expect((await grantsOf(table, id)).map((grant) => grant.category)).toEqual(['rm']);
    expect((await overviewOf(table)).grants.filter((grant) => grant.sessionId === id).map((grant) => grant.category)).toEqual(['rm']);
    const rules = (await table[`GET ${BASE}/guardrails/sessions/:id/rules`]!(request(id))).body as { ok: boolean; categories: { name: string; bypassable: boolean }[] };
    expect(rules.ok).toBe(true);
    expect(rules.categories.filter((category) => category.bypassable).map((category) => category.name)).toEqual(['kill', 'git-commit-push', 'rm']);
  });

  it('add: the answer says what was made, and the new bypass is in the grants route and the overview (the body is what the page action sends: no sessionId of the URL)', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: writes');
    const echoed = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { sessionId: id, categories: ['kill'], mode: '10m', rationale: 'stop the dev server' }));
    expect(echoed.status).toBe(400);
    const answer = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { categories: ['kill'], mode: '10m', rationale: 'stop the dev server' }));
    const added = answer.body as GrantsAddedDto;
    expect(added).toMatchObject({ ok: true, mode: '10m', sessionId: id, counts: { granted: 1 } });
    expect(added.results[0]).toMatchObject({ category: 'kill', status: 'granted' });
    expect(added.results[0]?.id).toMatch(/^[0-9a-f]{8}$/);
    const grants = await grantsOf(table, id);
    expect(grants.map((grant) => [grant.category, grant.reason])).toEqual([['rm', 'clean the build folder'], ['kill', 'stop the dev server']]);
    expect((await overviewOf(table)).grants.filter((grant) => grant.sessionId === id)).toHaveLength(2);
  });

  it('add: several categories at once make one bypass each, one outcome each; a category that cannot be bypassed or that the plugin holds back is refused alone and writes nothing', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: writes');
    const answer = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { categories: ['kill', 'secrets', 'git-commit-push', 'rm'], mode: '10m', rationale: 'x' }));
    const added = answer.body as GrantsAddedDto;
    expect(added.results.map((result) => [result.category, result.status, result.code])).toEqual([
      ['kill', 'granted', ''],
      ['secrets', 'refused', 'not-bypassable'],
      ['git-commit-push', 'refused', 'spam-lock'],
      ['rm', 'granted', ''],
    ]);
    expect(added.counts).toEqual({ granted: 2, refused: 2, failed: 0, 'not-attempted': 0 });
    // The seed rm bypass and the two new ones.
    expect((await grantsOf(table, id)).map((grant) => grant.category)).toEqual(['rm', 'kill', 'rm']);
  });

  it('add: more than 6 categories, a repeated one and the old single field are refused and write nothing', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: writes');
    const many = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { categories: ['kill', 'rm', 'a', 'b', 'c', 'd', 'e'], mode: '10m', rationale: 'x' }));
    const twice = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { categories: ['rm', 'rm'], mode: '10m', rationale: 'x' }));
    const old = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { category: 'rm', mode: '10m', rationale: 'x' }));
    expect([many.status, twice.status, old.status]).toEqual([400, 400, 400]);
    expect(await grantsOf(table, id)).toHaveLength(1);
  });

  it('add: a "once" bypass lists with one use left, and an unknown duration is refused and writes nothing', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: writes');
    await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { categories: ['kill'], mode: 'once', rationale: 'x' }));
    expect((await grantsOf(table, id)).find((grant) => grant.category === 'kill')).toMatchObject({ mode: 'once', usesLeft: 1 });
    const mode = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { categories: ['rm'], mode: '1y', rationale: 'x' }));
    expect(mode.status).toBe(400);
    expect(await grantsOf(table, id)).toHaveLength(2);
  });

  it('add: a body field the route does not know (the folder, for one) is refused, as the real route refuses it', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: writes');
    const answer = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { categories: ['rm'], mode: '10m', rationale: 'x', cwd: '/etc' }));
    expect(answer.status).toBe(400);
    expect(messageOf(answer)).toContain("'cwd'");
    expect(await grantsOf(table, id)).toHaveLength(1);
  });

  it('revoke: the bypass leaves the grants route and the overview, and revoking it again says it is not there', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: writes');
    const [grant] = await grantsOf(table, id);
    const answer = await table[`POST ${BASE}/guardrails/grants/:id/revoke`]!(request(grant!.id, { sessionId: id }));
    expect(answer.body as GrantRevokedDto).toMatchObject({ ok: true, id: grant!.id, category: 'rm', sessionId: id, auditError: '' });
    expect(await grantsOf(table, id)).toEqual([]);
    expect((await overviewOf(table)).grants.filter((candidate) => candidate.sessionId === id)).toEqual([]);
    const again = await table[`POST ${BASE}/guardrails/grants/:id/revoke`]!(request(grant!.id, { sessionId: id }));
    expect(again.status).toBe(404);
    expect(messageOf(again)).toContain('may have expired or been revoked already');
  });

  it('revoke: a body without the session id, or with another field, is refused', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: writes');
    const [grant] = await grantsOf(table, id);
    expect((await table[`POST ${BASE}/guardrails/grants/:id/revoke`]!(request(grant!.id))).status).toBe(400);
    const extra = await table[`POST ${BASE}/guardrails/grants/:id/revoke`]!(request(grant!.id, { sessionId: id, cwd: '/etc' }));
    expect(extra.status).toBe(400);
    expect(await grantsOf(table, id)).toHaveLength(1);
  });

  it('"Bypass: refused": add and revoke fail with the expired PIN text at the top level (where the shell fetcher reads it), and the list does not change', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: refused');
    const [grant] = await grantsOf(table, id);
    const add = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { categories: ['rm'], mode: '10m', rationale: 'x' }));
    const revoke = await table[`POST ${BASE}/guardrails/grants/:id/revoke`]!(request(grant!.id, { sessionId: id }));
    for (const answer of [add, revoke]) {
      expect(answer.status).toBe(409);
      expect(messageOf(answer)).toMatch(/^The PIN was entered more than 10 minutes ago: enter it again and retry\. The PIN may also be locked/);
      expect(answer.body).toMatchObject({ ok: false, error: { code: 'pin-expired' } });
    }
    expect(await grantsOf(table, id)).toHaveLength(1);
  });

  it('every write takes a moment (the busy state can be seen), none is held', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: writes');
    const answer = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { categories: ['rm'], mode: '10m', rationale: 'x' }));
    expect(answer.delayMs).toBeGreaterThan(0);
    expect(answer.delayMs).toBeLessThan(5000);
  });
});

describe('the "bypass-writes" scenario holds the busy state of Add bypass on a reason with [hold]', () => {
  it('a reason containing [hold] makes the add answer after an hour (the dialog stays busy), a reason without it answers in under 5 s', async () => {
    const table = fresh();
    const id = await idOf(table, 'Bypass: writes');
    const held = await table[`POST ${BASE}/guardrails/sessions/:id/grants`]!(request(id, { categories: ['rm'], mode: '10m', rationale: 'x [hold]' }));
    expect(held.delayMs).toBeGreaterThanOrEqual(60 * 60_000);
  });
});
