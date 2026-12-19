import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { describe, expect, it } from 'vitest';
import type { BackgroundTasksResponse, SessionsOk } from '../commons/api.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

function routes() {
  const scenario = scenarios.find((candidate) => candidate.id === 'background-tasks');
  if (scenario === undefined) {
    throw new Error("the scenario 'background-tasks' is missing");
  }
  return scenario.create().routes;
}

const request = (params: Record<string, string> = {}): ScenarioRequest => ({ method: 'GET', path: '', params, query: new URLSearchParams(''), body: undefined });

describe('the "background-tasks" scenario holds each state of the Background tasks section', () => {
  it('lists three sessions: tasks, older not checked, unreadable', async () => {
    const table = routes();
    const sessions = (await table[`GET ${BASE}/sessions`]!(request())).body as SessionsOk;
    const answers = await Promise.all(sessions.sessions.map(async (row) => (await table[`GET ${BASE}/sessions/:id/background-tasks`]!(request({ id: row.sessionId }))).body as BackgroundTasksResponse));
    expect(answers).toHaveLength(3);
    expect(answers[0]).toMatchObject({ ok: true, reachedStart: true, note: '', tasks: [{ name: 'Bash' }, { name: 'Monitor' }, { name: 'Bash' }] });
    expect((answers[0] as { tasks: { startedAt?: number }[] }).tasks[2]).not.toHaveProperty('startedAt');
    expect(answers[1]).toMatchObject({ ok: true, reachedStart: false, note: expect.stringMatching(/Older tasks could not be checked/) });
    expect(answers[2]).toMatchObject({ ok: false, error: { code: 'transcript-unreadable' } });
  });

  it('every other scenario answers the route with no task (the page never fails on it)', async () => {
    const other = scenarios.find((candidate) => candidate.id === 'daemon-stale');
    const table = other!.create().routes;
    const answer = await table[`GET ${BASE}/sessions/:id/background-tasks`]!(request({ id: 'x' }));
    expect(answer.body).toEqual({ ok: true, sessionId: 'x', tasks: [], reachedStart: true, note: '' });
  });
});
