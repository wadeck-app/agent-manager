import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import scenarios from '../index.js';

const BASE = '/api/modules/agent-manager';
const HELD_AT_LEAST_MS = 5 * 60_000;
const request: ScenarioRequest = { method: 'GET', path: '', params: {}, query: new URLSearchParams(''), body: undefined };

describe('the "page-loading" scenario', () => {
  it('is listed for the Agents page with a hint', () => {
    const found = scenarios.find((candidate) => candidate.id === 'page-loading');
    expect(found?.pages).toContain('/agents');
    expect(found?.hint?.length ?? 0).toBeGreaterThan(20);
  });

  it('holds the sessions source (and so the whole first load): the answer comes after minutes', async () => {
    const found = scenarios.find((candidate) => candidate.id === 'page-loading');
    if (found === undefined) {
      throw new Error("the scenario 'page-loading' is missing");
    }
    const answer = await found.create().routes[`GET ${BASE}/sessions`]!(request);
    expect(answer.delayMs).toBeGreaterThanOrEqual(HELD_AT_LEAST_MS);
  });
});
