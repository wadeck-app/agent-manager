import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ID, putSession, textLine, toolResultLine, toolUseLine, transcriptFile, useSandbox, userLine, writeLines } from './apiFixtures.js';
import { ENTRY_LIMITS, FULL_RESULT_CHARS } from './entryRoute.js';
import { INPUT_PREVIEW_CHARS, LOG_LIMITS } from './logRoute.js';
import { makeModule } from './testKit.js';

const box = useSandbox();

const call = (path: string) => makeModule({ dataDir: box.data }).call('GET', path);
const log = (id: string) => call(`/sessions/${id}/log`);

interface Shown {
  key: string;
  offset: number;
  resultOffset?: number;
}
const entryUrl = (id: string, shown: Shown): string => `/sessions/${id}/log/entry?key=${encodeURIComponent(shown.key)}&offset=${shown.offset}${shown.resultOffset === undefined ? '' : `&resultOffset=${shown.resultOffset}`}`;

/** The entry of the log answer that matches, as the page holds it. */
async function shownOf(id: string, kind: string): Promise<Shown & Record<string, unknown>> {
  const { body } = await log(id);
  const found = body.entries.find((entry: { kind: string }) => entry.kind === kind);
  if (found === undefined) {
    throw new Error(`the log has no entry of kind ${kind}: ${JSON.stringify(body)}`);
  }
  return found;
}

describe('GET /sessions/:sessionId/log: a large tool input keeps a preview', () => {
  it(`keeps the first ${INPUT_PREVIEW_CHARS} characters of the raw JSON text of the input, input {} and the flag`, async () => {
    const id = putSession(box, process.pid);
    const input = { file_path: 'a.ts', content: 'q'.repeat(LOG_LIMITS.inputChars + 100) };
    writeLines(transcriptFile(box, id), [toolUseLine(1, 'toolu_1', 'Write', input)]);
    const shown = await shownOf(id, 'tool-call');
    expect(shown).toMatchObject({ input: {}, inputTruncated: true });
    expect(shown['inputPreview']).toHaveLength(200);
    expect(shown['inputPreview']).toBe(JSON.stringify(input).slice(0, 200));
    expect(shown['inputPreview']).toMatch(/^\{"file_path":"a\.ts","content":"qqq/);
  });

  it('a small input has no preview: it is sent whole', async () => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [toolUseLine(1, 'toolu_1', 'Bash', { command: 'npm test' })]);
    const shown = await shownOf(id, 'tool-call');
    expect(shown).toMatchObject({ input: { command: 'npm test' }, inputTruncated: false });
    expect(shown).not.toHaveProperty('inputPreview');
  });
});

describe('GET /sessions/:sessionId/log/entry: the whole content of one entry', () => {
  it.each([
    ['a user prompt', 'user-prompt', (text: string) => userLine(1, text), 6000],
    ['an assistant text', 'assistant-text', (text: string) => textLine(1, text), 5000],
  ])('%s shortened by the log comes back whole', async (_name, kind, line, chars) => {
    const id = putSession(box, process.pid);
    const text = Array.from({ length: chars }, (_v, i) => String.fromCharCode(97 + (i % 26))).join('');
    writeLines(transcriptFile(box, id), [line(text)]);
    const shown = await shownOf(id, kind);
    expect(shown).toMatchObject({ textTruncated: true });
    expect((shown['text'] as string).length).toBe(LOG_LIMITS.textChars);
    const answer = await call(entryUrl(id, shown));
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ ok: true, sessionId: id, limits: ENTRY_LIMITS, entry: { kind, key: shown.key, text, textTruncated: false } });
  });

  it('a thinking block comes back whole (its key is the one of the log)', async () => {
    const id = putSession(box, process.pid);
    const thinking = 'think '.repeat(1000);
    const line = textLine(1, 'x');
    ((line['message'] as { content: unknown[] })['content'] as unknown[])[0] = { type: 'thinking', thinking, signature: 's' };
    writeLines(transcriptFile(box, id), [line]);
    const shown = await shownOf(id, 'thinking');
    expect(shown).toMatchObject({ textTruncated: true });
    const answer = await call(entryUrl(id, shown));
    expect(answer.body.entry).toMatchObject({ kind: 'thinking', text: thinking, textTruncated: false });
  });

  it('a large tool input comes back whole, without the preview', async () => {
    const id = putSession(box, process.pid);
    const input = { file_path: 'a.ts', content: 'q'.repeat(5000) };
    writeLines(transcriptFile(box, id), [toolUseLine(1, 'toolu_1', 'Write', input)]);
    const shown = await shownOf(id, 'tool-call');
    const answer = await call(entryUrl(id, shown));
    expect(answer.body.entry).toMatchObject({ kind: 'tool-call', key: 'call:toolu_1', input, inputTruncated: false, status: 'running' });
    expect(answer.body.entry).not.toHaveProperty('inputPreview');
  });

  it('a tool result cut at the preview comes back whole through resultOffset, with the call completed', async () => {
    const id = putSession(box, process.pid);
    const result = Array.from({ length: 3000 }, (_v, i) => `line ${i}`).join('\n').slice(0, 3000);
    writeLines(transcriptFile(box, id), [userLine(1, 'go'), toolUseLine(2, 'toolu_1', 'Bash', { command: 'cat big' }), toolResultLine(3, 'toolu_1', result), textLine(4, 'done')]);
    const shown = await shownOf(id, 'tool-call');
    expect(shown).toMatchObject({ resultPreviewTruncated: true, resultBytes: 3000 });
    expect(typeof shown.resultOffset).toBe('number');
    const answer = await call(entryUrl(id, shown));
    expect(answer.body.entry).toMatchObject({ kind: 'tool-call', status: 'ok', resultPreview: result, resultPreviewTruncated: false, resultBytes: 3000 });
  });

  it('says it when even the full read is capped: a text over the reader cap, a result over the result cap, a tool input over its cap', async () => {
    const id = putSession(box, process.pid);
    const result = 'r'.repeat(FULL_RESULT_CHARS + 500);
    writeLines(transcriptFile(box, id), [
      userLine(1, 'p'.repeat(ENTRY_LIMITS.textChars + 300)),
      toolUseLine(2, 'toolu_1', 'Write', { content: 'c'.repeat(ENTRY_LIMITS.inputChars + 300) }),
      toolResultLine(3, 'toolu_1', result),
    ]);
    const prompt = await shownOf(id, 'user-prompt');
    const text = await call(entryUrl(id, prompt));
    expect(text.body.entry).toMatchObject({ textTruncated: true, textBytes: ENTRY_LIMITS.textChars + 300 });
    expect(text.body.entry.text).toHaveLength(ENTRY_LIMITS.textChars);
    expect(text.body.limits.textChars).toBe(ENTRY_LIMITS.textChars);
    const shown = await shownOf(id, 'tool-call');
    const full = await call(entryUrl(id, shown));
    expect(full.body.entry).toMatchObject({ inputTruncated: true, resultPreviewTruncated: true, resultBytes: FULL_RESULT_CHARS + 500 });
    expect(full.body.entry.resultPreview).toHaveLength(FULL_RESULT_CHARS);
    expect(full.body.limits).toEqual({ textChars: 20_000, inputChars: 8192, resultChars: FULL_RESULT_CHARS });
  });

  it('a line over 1 MiB is refused with entry-too-large and where to read it', async () => {
    const id = putSession(box, process.pid);
    const file = transcriptFile(box, id);
    const head = JSON.stringify(userLine(1, 'first'));
    const big = JSON.stringify(userLine(2, 'b'.repeat(1_100_000)));
    writeFileSync(file, `${head}\n${big}\n`);
    const offset = Buffer.byteLength(head) + 1;
    const answer = await call(`/sessions/${id}/log/entry?key=${offset}.0&offset=${offset}`);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'entry-too-large', hint: expect.stringContaining('transcript file') } });
  });
});

describe('GET /sessions/:sessionId/log/entry: errors, each with a hint', () => {
  async function session(): Promise<{ id: string; prompt: Shown & Record<string, unknown> }> {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [userLine(1, 'u'.repeat(5000)), textLine(2, 'answer')]);
    return { id, prompt: await shownOf(id, 'user-prompt') };
  }

  it('an unknown key on a real line is entry-not-found (404) with a reload hint', async () => {
    const { id, prompt } = await session();
    const answer = await call(`/sessions/${id}/log/entry?key=${prompt.offset}.7&offset=${prompt.offset}`);
    expect(answer).toMatchObject({ status: 404, body: { ok: false, error: { code: 'entry-not-found', message: expect.stringContaining("no entry '0.7'"), hint: expect.stringContaining('reload the log') } } });
  });

  it('an unknown call id is entry-not-found', async () => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [toolUseLine(1, 'toolu_1', 'Bash', { command: 'a' })]);
    const shown = await shownOf(id, 'tool-call');
    const answer = await call(`/sessions/${id}/log/entry?key=call:toolu_2&offset=${shown.offset}`);
    expect(answer).toMatchObject({ status: 404, body: { error: { code: 'entry-not-found' } } });
  });

  it.each([
    ['an offset that is not the start of a line', (o: number) => `key=${o + 1}.0&offset=${o + 1}`, 'not the start of a line'],
    ['an offset beyond the end of the file', () => 'key=999999.0&offset=999999', 'beyond the end'],
  ])('%s is entry-not-found', async (_name, query, text) => {
    const { id, prompt } = await session();
    const answer = await call(`/sessions/${id}/log/entry?${query(prompt.offset)}`);
    expect(answer).toMatchObject({ status: 404, body: { ok: false, error: { code: 'entry-not-found', message: expect.stringContaining(text) } } });
  });

  it('a resultOffset that holds no result of the call is entry-not-found', async () => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [toolUseLine(1, 'toolu_1', 'Bash', { command: 'a' }), textLine(2, 'not a result')]);
    const shown = await shownOf(id, 'tool-call');
    const text = await shownOf(id, 'assistant-text');
    const answer = await call(entryUrl(id, { key: shown.key, offset: shown.offset, resultOffset: text.offset }));
    expect(answer).toMatchObject({ status: 404, body: { error: { code: 'entry-not-found', message: expect.stringContaining('holds no result of the call') } } });
  });

  it.each([
    ['no key', 'offset=0', "'key' must be"],
    ['a malformed key', 'key=../../x&offset=0', "'key' must be"],
    ['no offset', 'key=0.0', "'offset' is required"],
    ['an offset that is not a number', 'key=0.0&offset=abc', "'offset' must be a whole number"],
    ['a resultOffset that is not a number', 'key=call:t&offset=0&resultOffset=-1', "'resultOffset' must be a whole number"],
    ['a key of another line', 'key=5.0&offset=0', 'does not belong to the line'],
  ])('%s is a 400 with a hint', async (_name, query, text) => {
    const { id } = await session();
    const answer = await call(`/sessions/${id}/log/entry?${query}`);
    expect(answer).toMatchObject({ status: 400, body: { ok: false, error: { code: 'bad-request', message: expect.stringContaining(text), hint: expect.any(String) } } });
    expect(answer.body.error.hint).not.toBe('');
  });

  it('a session that is not in the registry is a 404 with a hint, and so is an unsafe id', async () => {
    putSession(box, process.pid);
    const unknown = await call(`/sessions/${ID(999_999)}/log/entry?key=0.0&offset=0`);
    expect(unknown).toMatchObject({ status: 404, body: { ok: false, error: { code: 'unknown-session', hint: expect.stringContaining('refresh') } } });
    const unsafe = await call(`/sessions/${encodeURIComponent('../../x')}/log/entry?key=0.0&offset=0`);
    expect(unsafe).toMatchObject({ status: 404, body: { error: { code: 'unknown-session' } } });
  });

  it('an entry of another session is not served: the offset is looked up in the transcript of the session of the URL only', async () => {
    const first = await session();
    // A second live session (the parent process) whose transcript is short: the offset of the first one's second line is beyond its end.
    const other = putSession(box, process.ppid);
    writeLines(transcriptFile(box, other), [userLine(1, 'short')]);
    const beyond = await shownOf(first.id, 'assistant-text');
    const answer = await call(`/sessions/${other}/log/entry?key=${beyond.key}&offset=${beyond.offset}`);
    expect(answer).toMatchObject({ status: 404, body: { ok: false, error: { code: 'entry-not-found' } } });
    // The same key and offset in the session that has the line give that session's own text, never the other one's.
    const own = await call(`/sessions/${other}/log/entry?key=${first.prompt.key}&offset=${first.prompt.offset}`);
    expect(own.body.entry.text).toBe('short');
  });

  it('a session without a transcript is entry-not-found with a hint', async () => {
    const id = putSession(box, process.pid);
    const answer = await call(`/sessions/${id}/log/entry?key=0.0&offset=0`);
    expect(answer).toMatchObject({ status: 404, body: { ok: false, error: { code: 'entry-not-found', hint: expect.any(String) } } });
  });

  it('an unreadable registry is an inline error with the registry hint', async () => {
    process.env['AGENT_MANAGER_SESSIONS_DIR'] = `${box.registry}-missing`;
    const answer = await call(`/sessions/${ID(1)}/log/entry?key=0.0&offset=0`);
    expect(answer).toMatchObject({ status: 200, body: { ok: false, error: { code: 'registry-unreadable' } } });
    expect(answer.body.error.hint).toContain('AGENT_MANAGER_SESSIONS_DIR');
  });
});
