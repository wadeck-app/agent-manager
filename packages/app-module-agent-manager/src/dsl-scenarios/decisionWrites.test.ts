import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { HcPermissionOk, OwnedPermissionsOk, SessionsOk } from '../commons/api.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

function fresh() {
  const found = scenarios.find((candidate) => candidate.id === 'decision-writes');
  if (found === undefined) {
    throw new Error("the scenario 'decision-writes' is missing");
  }
  return found.create().routes;
}

function request(id: string, body: unknown = undefined, extra: Record<string, string> = {}): ScenarioRequest {
  return { method: 'POST', path: '', params: { id, ...extra }, query: new URLSearchParams(''), body };
}

type Table = ReturnType<typeof fresh>;

const rowsOf = async (table: Table) => ((await table[`GET ${BASE}/sessions`]!(request('s'))).body as SessionsOk).sessions;

async function idOf(table: Table, name: string): Promise<string> {
  const found = (await rowsOf(table)).find((candidate) => candidate.displayName === name);
  if (found === undefined) {
    throw new Error(`no row named '${name}'`);
  }
  return found.sessionId;
}

const messageOf = (answer: { body?: unknown }): string => (answer.body as { message: string }).message;
const waiting = async (table: Table, id: string) => ((await table[`GET ${BASE}/owned/:id/permissions`]!(request(id))).body as OwnedPermissionsOk).permissions.map((permission) => permission.requestId);
const hcOf = async (table: Table, id: string) => (await table[`GET ${BASE}/sessions/:id/hc-permission`]!(request(id))).body as HcPermissionOk;
// The page actions declare omitUrlParamsFromBody: the body is the decision only, never the placeholders of the URL.
const decide = (table: Table, id: string, requestId: string, body: object) => table[`POST ${BASE}/owned/:id/permissions/:requestId`]!(request(id, { ...body }, { requestId }));
const decideHc = (table: Table, id: string, body: object) => table[`POST ${BASE}/sessions/:id/hc-permission`]!(request(id, { ...body }));

const WEB = 'Decision: Web (allow, deny)';
const TERMINAL = 'Decision: terminal (allow, deny)';
const WEB_REFUSED = 'Decision: Web refused';
const TERMINAL_REFUSED = 'Decision: terminal refused';

describe('the "decision-writes" scenario answers the permission decisions and changes what waits', () => {
  it('lists the four rows; each Web row waits on two requests, each terminal row shows a dialog', async () => {
    const table = fresh();
    expect((await rowsOf(table)).map((candidate) => candidate.displayName)).toEqual([WEB, TERMINAL, WEB_REFUSED, TERMINAL_REFUSED]);
    expect(await waiting(table, await idOf(table, WEB))).toEqual(['req-1', 'req-2']);
    expect(await hcOf(table, await idOf(table, TERMINAL))).toMatchObject({ ok: true, state: 'prompt', prompt: { promptId: 'prompt-1' } });
  });

  it('Web, allow: the request leaves the list and the row counts one less (the body is what the page action sends: no id nor requestId of the URL)', async () => {
    const table = fresh();
    const id = await idOf(table, WEB);
    const echoed = await table[`POST ${BASE}/owned/:id/permissions/:requestId`]!(request(id, { id, requestId: 'req-1', decision: 'allow' }, { requestId: 'req-1' }));
    expect(echoed.status).toBe(400);
    const answer = await decide(table, id, 'req-1', { decision: 'allow' });
    expect(answer.body).toEqual({ ok: true, sessionId: id, requestId: 'req-1', decision: 'allow' });
    expect(await waiting(table, id)).toEqual(['req-2']);
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === id)).toMatchObject({ pendingPermissions: 1, ownedState: 'requires_action' });
  });

  it('Web, deny with a reason: the last request leaves, the row is idle again, and the same request answered twice is refused (404) like the daemon does', async () => {
    const table = fresh();
    const id = await idOf(table, WEB);
    await decide(table, id, 'req-1', { decision: 'allow' });
    expect((await decide(table, id, 'req-2', { decision: 'deny', message: 'not here' })).body).toMatchObject({ ok: true, decision: 'deny' });
    expect(await waiting(table, id)).toEqual([]);
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === id)).toMatchObject({ pendingPermissions: 0, ownedState: 'idle' });
    const again = await decide(table, id, 'req-1', { decision: 'allow' });
    expect(again.status).toBe(404);
    expect(again.body).toMatchObject({ ok: false, error: { code: 'unknown-permission-request' } });
    expect(messageOf(again)).toMatch(/\. .+/);
  });

  it('Web, a body the route refuses: a decision that is not allow or deny, a message with an allow, a field it does not know (400); the list does not change', async () => {
    const table = fresh();
    const id = await idOf(table, WEB);
    const bad = await decide(table, id, 'req-1', { decision: 'maybe' });
    expect(bad.status).toBe(400);
    expect(messageOf(bad)).toContain('decision "maybe" is not valid');
    const message = await decide(table, id, 'req-1', { decision: 'allow', message: 'go' });
    expect(message.status).toBe(400);
    const extra = await decide(table, id, 'req-1', { decision: 'allow', always: true });
    expect(extra.status).toBe(400);
    expect(messageOf(extra)).toContain("Unknown field(s) in the body: 'always'");
    expect(await waiting(table, id)).toEqual(['req-1', 'req-2']);
  });

  it('Web refused: every decision fails with the text of the daemon at the top level and the request stays', async () => {
    const table = fresh();
    const id = await idOf(table, WEB_REFUSED);
    const answer = await decide(table, id, 'req-1', { decision: 'allow' });
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'daemon-refused' } });
    expect(messageOf(answer)).toMatch(/\. .+/);
    expect(await waiting(table, id)).toEqual(['req-1', 'req-2']);
  });

  it('terminal, allow: the keys typed are enter, the dialog is gone and the row is working again (the body has no sessionId of the URL)', async () => {
    const table = fresh();
    const id = await idOf(table, TERMINAL);
    const answer = await decideHc(table, id, { decision: 'allow', promptId: 'prompt-1' });
    expect(answer.body).toMatchObject({ ok: true, sessionId: id, decision: 'allow', promptId: 'prompt-1', terminal: 't21', keys: ['enter'], effect: 'closed', statusAfter: 'working' });
    expect(await hcOf(table, id)).toMatchObject({ ok: true, state: 'none', terminal: 't21' });
    expect((await rowsOf(table)).find((candidate) => candidate.sessionId === id)).toMatchObject({ state: 'working' });
    // Answered: the same dialog cannot be answered again.
    const again = await decideHc(table, id, { decision: 'deny', promptId: 'prompt-1' });
    expect(again.status).toBe(409);
    expect(again.body).toMatchObject({ error: { code: 'already-answered' } });
    expect(messageOf(again)).toMatch(/\. .+/);
  });

  it('terminal, deny types esc; another prompt id is refused (the dialog changed) and a body the route refuses is a 400; the dialog stays', async () => {
    const table = fresh();
    const id = await idOf(table, TERMINAL);
    const changed = await decideHc(table, id, { decision: 'allow', promptId: 'prompt-0' });
    expect(changed.status).toBe(409);
    expect(changed.body).toMatchObject({ error: { code: 'prompt-changed' } });
    expect((await decideHc(table, id, { decision: 'always', promptId: 'prompt-1' })).status).toBe(400);
    expect((await decideHc(table, id, { decision: 'allow', promptId: 'prompt-1', extra: 1 })).status).toBe(400);
    expect(await hcOf(table, id)).toMatchObject({ state: 'prompt' });
    expect((await decideHc(table, id, { decision: 'deny', promptId: 'prompt-1' })).body).toMatchObject({ ok: true, decision: 'deny', keys: ['esc'] });
  });

  it('terminal refused: every decision fails with the text of hc at the top level and the dialog stays', async () => {
    const table = fresh();
    const id = await idOf(table, TERMINAL_REFUSED);
    const answer = await decideHc(table, id, { decision: 'allow', promptId: 'prompt-1' });
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'terminal-gone' } });
    expect(messageOf(answer)).toMatch(/\. .+/);
    expect(await hcOf(table, id)).toMatchObject({ state: 'prompt' });
  });
});
