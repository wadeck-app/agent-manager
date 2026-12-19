import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { SessionsOk } from '../commons/api.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';
const HELD_AT_LEAST_MS = 5 * 60_000;

function routesOf(id: string) {
  const found = scenarios.find((candidate) => candidate.id === id);
  if (found === undefined) {
    throw new Error(`the scenario '${id}' is missing`);
  }
  return found.create().routes;
}

const request: ScenarioRequest = { method: 'POST', path: '', params: {}, query: new URLSearchParams(''), body: undefined };

describe('the "daemon-start" scenarios (D78)', () => {
  it('the page sees the daemon as down (GET /sessions ownedError daemon-not-running)', async () => {
    const body = (await routesOf('daemon-start')[`GET ${BASE}/sessions`]!(request)).body as SessionsOk;
    expect(body.ownedError?.code).toBe('daemon-not-running');
  });

  it('daemon-start: the start fails with the reason, the register fix and the manual command, after a delay long enough to see the loading state', async () => {
    const answer = await routesOf('daemon-start')[`POST ${BASE}/daemon/start`]!(request);
    expect(answer.status).toBe(409);
    expect(answer.delayMs).toBeGreaterThan(500);
    expect(JSON.stringify(answer.body)).toMatch(/cli-bundle-unknown.*agent-manager cli register.*agent-manager start --detach/s);
  });

  it('daemon-start-loading: the start never answers (held)', async () => {
    const answer = await routesOf('daemon-start-loading')[`POST ${BASE}/daemon/start`]!(request);
    expect(answer.delayMs).toBeGreaterThanOrEqual(HELD_AT_LEAST_MS);
  });

  it('daemon-start-ok: the start succeeds with a pid, and the daemon is up at the next read of the list (the banner of the page goes away)', async () => {
    const table = routesOf('daemon-start-ok');
    expect(((await table[`GET ${BASE}/sessions`]!(request)).body as SessionsOk).ownedError?.code).toBe('daemon-not-running');
    const answer = await table[`POST ${BASE}/daemon/start`]!(request);
    expect(answer.body).toMatchObject({ ok: true, started: true, pid: 4242 });
    expect(((await table[`GET ${BASE}/sessions`]!(request)).body as SessionsOk).ownedError).toBeNull();
  });

  it('daemon-start (the failing one) and daemon-start-loading leave the daemon down', async () => {
    for (const id of ['daemon-start', 'daemon-start-loading']) {
      const table = routesOf(id);
      await table[`POST ${BASE}/daemon/start`]!(request);
      expect(((await table[`GET ${BASE}/sessions`]!(request)).body as SessionsOk).ownedError?.code).toBe('daemon-not-running');
    }
  });

  it('the failing start carries the text at the top level too (the shell fetcher throws it), with the code, message and hint nested as the route answers', async () => {
    const answer = await routesOf('daemon-start')[`POST ${BASE}/daemon/start`]!(request);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'cli-bundle-unknown' }, message: expect.stringMatching(/cli-bundle\.json does not exist.*agent-manager cli register/s) });
  });
});
