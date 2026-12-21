import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { SessionsOk } from '../commons/api.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';
const HELD_AT_LEAST_MS = 5 * 60_000;

const request = (params: Record<string, string> = {}): ScenarioRequest => ({ method: 'GET', path: '', params, query: new URLSearchParams(''), body: undefined });

describe('the "batch-slow-rules" scenario', () => {
  const found = scenarios.find((candidate) => candidate.id === 'batch-slow-rules');
  if (found === undefined) {
    throw new Error("the scenario 'batch-slow-rules' is missing");
  }
  const table = found.create().routes;

  it('lists six sessions, each in its own folder', async () => {
    const body = (await table[`GET ${BASE}/sessions`]!(request())).body as SessionsOk;
    expect(body.sessions).toHaveLength(6);
    expect(new Set(body.sessions.map((session) => session.cwd)).size).toBe(6);
  });

  it('answers the rules of the first three folders at once and holds the other three, so the progress stays at 3 of 6', async () => {
    const body = (await table[`GET ${BASE}/sessions`]!(request())).body as SessionsOk;
    const answers = await Promise.all(body.sessions.map((session) => table[`GET ${BASE}/guardrails/sessions/:id/rules`]!(request({ id: session.sessionId }))));
    expect(answers.map((answer) => answer.delayMs === undefined)).toEqual([true, true, true, false, false, false]);
    for (const answer of answers.slice(3)) {
      expect(answer.delayMs).toBeGreaterThanOrEqual(HELD_AT_LEAST_MS);
    }
  });
});
