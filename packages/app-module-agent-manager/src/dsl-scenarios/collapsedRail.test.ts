import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { LogOk, SessionsOk } from '../commons/api.js';
import type { GuardrailsOverviewDto, SessionGrantsDto } from '../commons/guardrails.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

function routes() {
  const scenario = scenarios.find((candidate) => candidate.id === 'collapsed-rail');
  if (scenario === undefined) {
    throw new Error("the scenario 'collapsed-rail' is missing");
  }
  return scenario.create().routes;
}

function request(params: Record<string, string> = {}): ScenarioRequest {
  return { method: 'GET', path: '', params, query: new URLSearchParams(''), body: undefined };
}

describe('the "collapsed-rail" scenario holds the data of the collapsed right rail: many sub-agents, recent blocks, active bypasses', () => {
  it('one session with 3 recent blocks, and its log lists 265 sub-agents', async () => {
    const table = routes();
    const sessions = (await table[`GET ${BASE}/sessions`]!(request())).body as SessionsOk;
    expect(sessions.sessions).toHaveLength(1);
    const row = sessions.sessions[0]!;
    expect(row.guardrailBlocks?.recent.total).toBe(3);
    const log = (await table[`GET ${BASE}/sessions/:id/log`]!(request({ id: row.sessionId }))).body as LogOk;
    expect(log.subagents).toHaveLength(265);
  });

  it('the overview and the grants route agree on 2 active bypasses of that session', async () => {
    const table = routes();
    const sessions = (await table[`GET ${BASE}/sessions`]!(request())).body as SessionsOk;
    const id = sessions.sessions[0]!.sessionId;
    const overview = (await table[`GET ${BASE}/guardrails/overview`]!(request())).body as GuardrailsOverviewDto;
    expect(overview.grants.filter((grant) => grant.sessionId === id)).toHaveLength(2);
    const grants = (await table[`GET ${BASE}/guardrails/sessions/:id/grants`]!(request({ id }))).body as SessionGrantsDto;
    expect(grants).toMatchObject({ ok: true, sessionId: id });
    expect(grants.grants).toHaveLength(2);
  });
});
