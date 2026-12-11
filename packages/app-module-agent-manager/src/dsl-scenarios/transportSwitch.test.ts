import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import scenarios from './index.js';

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
  transports: Array<{ transportId: string; selected: boolean; probed: boolean }>;
  selectedTransportId: string;
}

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
});
