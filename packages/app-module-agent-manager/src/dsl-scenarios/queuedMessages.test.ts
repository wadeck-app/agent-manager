import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import type { LogOk, SessionsOk } from '../commons/api.js';
import { markQueue } from '../dsl-components/detail/log/queueRows.js';
import { describeEntry } from '../dsl-components/detail/log/rowModel.js';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager';

const request = (params: Record<string, string> = {}): ScenarioRequest => ({ method: 'GET', path: '', params, query: new URLSearchParams(''), body: undefined });

async function rows() {
  const scenario = scenarios.find((candidate) => candidate.id === 'queued-messages');
  if (scenario === undefined) {
    throw new Error("the scenario 'queued-messages' is missing");
  }
  const table = scenario.create().routes;
  const sessions = (await table[`GET ${BASE}/sessions`]!(request())).body as SessionsOk;
  const id = sessions.sessions[0]!.sessionId;
  const log = (await table[`GET ${BASE}/sessions/:id/log`]!(request({ id }))).body as LogOk;
  return markQueue(log.entries).filter((entry) => entry.kind === 'queue-operation');
}

describe('the "queued-messages" scenario holds each state of a queued message', () => {
  it('shows one row per message with its word, and the task notification keeps its plain row', async () => {
    const queue = await rows();
    // Three folded messages and the plain task notification: the remove and the dequeue lines are not drawn.
    expect(queue).toHaveLength(4);
    const models = queue.map((entry) => describeEntry(entry));
    expect(models.map((model) => model.label)).toEqual(['You, queued', 'You, queued', 'Queue', 'You, queued']);
    expect(models.map((model) => model.summary)).toEqual([
      'also keep the tests green',
      'then update the docs',
      expect.stringContaining('enqueue (task-notification)'),
      'and rename the helper',
    ]);
    // The scenarios project runs in node (no DOM): the trailing word is the only child of the span element.
    const words = [0, 1, 3].map((index) => (models[index]!.trailing as ReactElement<{ children: string }>).props.children);
    expect(words).toEqual(['read mid-turn', 'started', 'waiting']);
    expect(models[2]!.trailing).toBeUndefined();
  });
});
