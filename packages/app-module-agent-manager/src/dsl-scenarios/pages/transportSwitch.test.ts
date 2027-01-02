import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import scenarios from '../index.js';

const BASE = '/api/modules/agent-manager/sessions/:id';

function routes() {
  const scenario = scenarios.find((candidate) => candidate.id === 'transport-switch');
  if (scenario === undefined) {
    throw new Error("the scenario 'transport-switch' is missing");
  }
  return scenario.create().routes;
}

function request(body: unknown = undefined, query = ''): ScenarioRequest {
  return { method: 'GET', path: '', params: { id: 's' }, query: new URLSearchParams(query), body };
}

interface Transports {
  transports: Array<{ transportId: string; selected: boolean; probed: boolean; isDefault: boolean }>;
  selectedTransportId: string;
  defaultTransportId: string;
}

const DEFAULT_ROUTE = 'PUT /api/modules/agent-manager/reply/transport/default';

describe('the "transport-switch" scenario', () => {
  it('starts on socket, probing only the selected transport unless probe=all', async () => {
    const table = routes();
    const closed = (await table[`GET ${BASE}/reply/status`]!(request())).body as Transports;
    expect(closed.selectedTransportId).toBe('socket');
    expect(closed.transports.map((entry) => [entry.transportId, entry.selected, entry.probed])).toEqual([
      ['socket', true, true],
      ['hc', false, false],
    ]);
    const open = (await table[`GET ${BASE}/reply/status`]!(request(undefined, 'probe=all'))).body as Transports;
    expect(open.transports.every((entry) => entry.probed)).toBe(true);
  });

  it('PUT selects hc in the next status, and null follows the default again', async () => {
    const table = routes();
    await table[`PUT ${BASE}/reply/transport`]!(request({ transportId: 'hc' }));
    const after = (await table[`GET ${BASE}/reply/status`]!(request(undefined, 'probe=all'))).body as Transports;
    expect(after.selectedTransportId).toBe('hc');
    expect(after.transports.find((entry) => entry.selected)?.transportId).toBe('hc');
    await table[`PUT ${BASE}/reply/transport`]!(request({ transportId: null }));
    const back = (await table[`GET ${BASE}/reply/status`]!(request())).body as Transports;
    expect(back.selectedTransportId).toBe('socket');
  });

  it('PUT /sessions/:id/reply/transport accepts the page action payload ({transportId} only) and a null transport follows the default again', async () => {
    const table = routes();
    expect((await table[`PUT ${BASE}/reply/transport`]!(request({ sessionId: 's', transportId: 'hc' }))).status).toBe(400);
    const put = await table[`PUT ${BASE}/reply/transport`]!(request({ transportId: 'hc' }));
    expect(put.body).toMatchObject({ ok: true, selectedTransportId: 'hc', sessionOverrideTransportId: 'hc' });
    expect(((await table[`GET ${BASE}/reply/status`]!(request())).body as Transports).selectedTransportId).toBe('hc');
    await table[`PUT ${BASE}/reply/transport`]!(request({ transportId: null }));
    expect(((await table[`GET ${BASE}/reply/status`]!(request())).body as Transports).selectedTransportId).toBe('socket');
  });

  it('PUT /sessions/:id/reply/transport refuses an unknown transport and an unknown field with the top-level message the shell fetcher throws, and keeps the choice', async () => {
    const table = routes();
    const unknown = await table[`PUT ${BASE}/reply/transport`]!(request({ transportId: 'nope' }));
    expect(unknown.status).toBe(400);
    expect((unknown.body as { message: string }).message).toContain('nope');
    const extra = await table[`PUT ${BASE}/reply/transport`]!(request({ transportId: 'hc', other: 1 }));
    expect(extra.status).toBe(400);
    expect((extra.body as { message: string }).message).toContain("'other'");
    expect(((await table[`GET ${BASE}/reply/status`]!(request())).body as Transports).selectedTransportId).toBe('socket');
  });

  it('PUT /reply/transport/default changes the default the next status shows, which a session without override follows', async () => {
    const table = routes();
    const put = await table[DEFAULT_ROUTE]!(request({ transportId: 'hc' }));
    expect(put.body).toEqual({ ok: true, defaultTransportId: 'hc' });
    const after = (await table[`GET ${BASE}/reply/status`]!(request())).body as Transports;
    expect(after.defaultTransportId).toBe('hc');
    expect(after.selectedTransportId).toBe('hc');
    expect(after.transports.map((entry) => [entry.transportId, entry.isDefault])).toEqual([
      ['socket', false],
      ['hc', true],
    ]);
  });

  it('a session override wins over the new default, and clearing it follows the new default', async () => {
    const table = routes();
    await table[DEFAULT_ROUTE]!(request({ transportId: 'hc' }));
    await table[`PUT ${BASE}/reply/transport`]!(request({ transportId: 'socket' }));
    const overridden = (await table[`GET ${BASE}/reply/status`]!(request())).body as Transports;
    expect(overridden.selectedTransportId).toBe('socket');
    expect(overridden.defaultTransportId).toBe('hc');
    await table[`PUT ${BASE}/reply/transport`]!(request({ transportId: null }));
    const followed = (await table[`GET ${BASE}/reply/status`]!(request())).body as Transports;
    expect(followed.selectedTransportId).toBe('hc');
  });

  it('PUT /reply/transport/default refuses an unknown transport with a top-level message and keeps the default', async () => {
    const table = routes();
    const put = await table[DEFAULT_ROUTE]!(request({ transportId: 'nope' }));
    expect(put.status).toBe(400);
    const body = put.body as { ok: boolean; message: string };
    expect(body.ok).toBe(false);
    expect(body.message).toContain('nope');
    const after = (await table[`GET ${BASE}/reply/status`]!(request())).body as Transports;
    expect(after.defaultTransportId).toBe('socket');
  });
});
