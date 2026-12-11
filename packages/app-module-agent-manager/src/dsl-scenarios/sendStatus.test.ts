import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import scenarios from './index.js';

const BASE = '/api/modules/agent-manager/sessions/:id';

function routes() {
  const scenario = scenarios.find((candidate) => candidate.id === 'send-status');
  if (scenario === undefined) {
    throw new Error("the scenario 'send-status' is missing");
  }
  return scenario.create().routes;
}

function request(body: unknown = undefined, query = ''): ScenarioRequest {
  return { method: 'GET', path: '', params: { id: 's' }, query: new URLSearchParams(query), body };
}

async function send(table: ReturnType<typeof routes>, text: string, priority = 'next') {
  return table[`POST ${BASE}/reply`]!(request({ text, messageId: `m-${text}`, priority }));
}

afterEach(() => {
  vi.useRealTimers();
});

describe('the "send-status" scenario holds every state of a sent message on demand', () => {
  it('a plain message: accepted after a short delay, echoed by the transcript 7 s later', async () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const table = routes();
    const answer = await send(table, 'hello');
    expect(answer.status ?? 200).toBe(200);
    expect(answer.delayMs).toBe(800);
    const early = await table[`GET ${BASE}/log`]!(request(undefined, 'after=c-0'));
    expect((early.body as { entries: unknown[] }).entries).toHaveLength(0);
    vi.setSystemTime(1_008_000);
    const late = await table[`GET ${BASE}/log`]!(request(undefined, 'after=c-0'));
    expect((late.body as { entries: unknown[] }).entries).toHaveLength(1);
  });

  it('"[slow]": the POST does not answer for minutes, so the row stays on "sending"', async () => {
    const answer = await send(routes(), 'please [slow]');
    expect(answer.delayMs).toBeGreaterThanOrEqual(5 * 60_000);
  });

  it('"[fail]": the POST is refused with an error that says why and what to do, so the row shows "failed"', async () => {
    const answer = await send(routes(), 'please [fail]');
    expect(answer.status).toBe(502);
    expect(answer.body).toMatchObject({ ok: false, error: { code: expect.any(String), message: expect.any(String), hint: expect.any(String) } });
  });

  it('"[fail]": the body also has the top-level "message. hint" the real route kit adds, because the shell fetcher throws only that (without it the page read "[object Object]")', async () => {
    const answer = await send(routes(), 'please [fail]');
    const body = answer.body as { message?: unknown; error: { message: string; hint: string } };
    expect(typeof body.message).toBe('string');
    expect(body.message).toContain(body.error.hint);
    expect(body.message).toContain('session socket refused');
  });

  it('"[hold]": accepted, never echoed by the transcript (the row stays on "sent", then "unconfirmed" after 2 minutes)', async () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const table = routes();
    const answer = await send(table, 'please [hold]');
    expect(answer.status ?? 200).toBe(200);
    vi.setSystemTime(1_000_000 + 10 * 60_000);
    const log = await table[`GET ${BASE}/log`]!(request(undefined, 'after=c-0'));
    expect((log.body as { entries: unknown[] }).entries).toHaveLength(0);
  });

  it('the priority sent by the composer is kept in the status the page polls (next and now)', async () => {
    const table = routes();
    await send(table, 'a', 'next');
    await send(table, 'b', 'now');
    const status = await table[`GET ${BASE}/reply/status`]!(request());
    expect((status.body as { messages: { priority: string }[] }).messages.map((message) => message.priority)).toEqual(['next', 'now']);
  });

  it('the hint lists how to reach each state', () => {
    const hint = scenarios.find((candidate) => candidate.id === 'send-status')?.hint ?? '';
    for (const word of ['[slow]', '[fail]', '[hold]', 'sending', 'sent', 'delivered', 'failed', 'unconfirmed', 'lightning', 'Interrupt now']) {
      expect(hint).toContain(word);
    }
  });
});
