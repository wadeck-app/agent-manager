import { describe, expect, it } from 'vitest';
import { ID, putSession, textLine, toolResultLine, toolUseLine, transcriptFile, ts, useSandbox, userLine, writeLines } from './apiFixtures.js';
import { makeModule } from './testKit.js';

const box = useSandbox();

const tasks = (id: string) => makeModule({ dataDir: box.data }).call('GET', `/sessions/${id}/background-tasks`);

const startBash = (seconds: number, id: string, command: string) => [
  toolUseLine(seconds, id, 'Bash', { command, run_in_background: true }),
  toolResultLine(seconds + 1, id, 'Command running in background with ID: b1'),
];

/** A completion notice of a task, as the transcript holds it (a user line of the task-notification origin). */
const notice = (seconds: number, toolUseId: string, status: string) => ({
  ...userLine(seconds, `<task-notification>\n<task-id>b1</task-id>\n<tool-use-id>${toolUseId}</tool-use-id>\n<status>${status}</status>\n<summary>x</summary>\n</task-notification>`),
  promptSource: 'system',
  origin: { kind: 'task-notification' },
  turnOrigin: 'task_notification',
});

describe('GET /sessions/:sessionId/background-tasks', () => {
  it('lists the background calls with no completion notice, with their name, one-line summary and start time', async () => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [
      userLine(0, 'go'),
      ...startBash(1, 'toolu_a', 'npm run watch'),
      ...startBash(5, 'toolu_b', 'queue wait ci'),
      notice(9, 'toolu_b', 'completed'),
      textLine(10, 'done'),
    ]);
    const answer = await tasks(id);
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({
      ok: true,
      sessionId: id,
      tasks: [{ id: 'toolu_a', name: 'Bash', summary: 'npm run watch', startedAt: Date.parse(ts(1)) }],
      reachedStart: true,
      note: '',
    });
  });

  it('a session with no background task answers an empty list that says the whole transcript was read', async () => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [userLine(0, 'go'), textLine(1, 'hi')]);
    expect((await tasks(id)).body).toEqual({ ok: true, sessionId: id, tasks: [], reachedStart: true, note: '' });
  });

  it('a transcript too large to read back to its start says that older tasks could not be checked', async () => {
    const id = putSession(box, process.pid);
    const filler = Array.from({ length: 30 }, (_unused, index) => textLine(10 + index, 'x'.repeat(100_000)));
    writeLines(transcriptFile(box, id), [userLine(0, 'go'), ...startBash(1, 'toolu_old', 'npm run watch'), ...filler]);
    const { body } = await tasks(id);
    expect(body).toMatchObject({ ok: true, reachedStart: false, note: expect.stringMatching(/Older tasks could not be checked/) });
  });

  it('a Monitor call counts as a background task', async () => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [userLine(0, 'go'), toolUseLine(1, 'toolu_m', 'Monitor', { command: 'tail -f log', description: 'watch the log' }), toolResultLine(2, 'toolu_m', 'Monitor started')]);
    const { body } = await tasks(id);
    expect(body.tasks).toEqual([expect.objectContaining({ id: 'toolu_m', name: 'Monitor' })]);
  });

  it('an unknown session is a 404 with an actionable error', async () => {
    const answer = await tasks(ID(999));
    expect(answer.status).toBe(404);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'unknown-session', hint: expect.any(String) } });
  });

  it('a session whose transcript is missing is an error, never an empty list', async () => {
    const id = putSession(box, process.pid);
    const answer = await tasks(id);
    expect(answer.body).toMatchObject({ ok: false, error: { message: expect.any(String), hint: expect.any(String) } });
    expect(answer.body).not.toHaveProperty('tasks');
  });

  describe('with ?inlineErrors=true (the page source of the view)', () => {
    const inlined = (id: string) => makeModule({ dataDir: box.data }).call('GET', `/sessions/${id}/background-tasks`, { query: { inlineErrors: 'true' } });

    it('an unknown session is answered 200 as data with the text to show (a failed source would blank the page)', async () => {
      const answer = await inlined(ID(999));
      expect(answer.status).toBe(200);
      expect(answer.body).toMatchObject({ ok: false, error: { code: 'unknown-session' }, errorText: expect.stringMatching(/No session .* in the registry.*\. /) });
    });

    it('a missing transcript is the same failure with its errorText, message then hint', async () => {
      const id = putSession(box, process.pid);
      const body = (await inlined(id)).body as { status?: number; error: { message: string; hint: string }; errorText: string };
      const { message, hint } = body.error;
      expect(body.errorText).toBe(`${message}. ${hint}`);
    });

    it('a good answer is unchanged', async () => {
      const id = putSession(box, process.pid);
      writeLines(transcriptFile(box, id), [userLine(0, 'go'), textLine(1, 'hi')]);
      expect((await inlined(id)).body).toEqual({ ok: true, sessionId: id, tasks: [], reachedStart: true, note: '' });
    });
  });
});
