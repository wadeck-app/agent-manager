import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { putSession, textLine, toolResultLine, transcriptFile, useSandbox, userLine, writeLines } from './apiFixtures.js';
import { checkImage, MAX_IMAGE_BYTES, sourcePathsOf } from './logImage.js';
import { makeModule } from './testKit.js';

const box = useSandbox();

/** The `message` of a failed answer. */
const messageOf = (body: unknown): string => {
  const { message } = (body as { error: { message: string } }).error;
  return message;
};

const call = (path: string) => makeModule({ dataDir: box.data }).call('GET', path);

/** A 1x1 png. */
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]).toString('base64');

type Obj = Record<string, unknown>;
const block = (data: string, mediaType = 'image/png'): Obj => ({ type: 'image', source: { type: 'base64', media_type: mediaType, data } });

/** The line Claude Code writes for a message with images: the text first, the images after. */
function imageLine(seconds: number, blocks: Obj[], text = '[Image #1] look at this'): Obj {
  const base = userLine(seconds, text);
  return { ...base, message: { role: 'user', content: [{ type: 'text', text }, ...blocks] } };
}

/** The meta line that follows it, one text block per image. */
function sourceLine(after: Obj, paths: string[]): Obj {
  const base = userLine(0, '');
  return { ...base, parentUuid: after['uuid'], isMeta: true, message: { role: 'user', content: paths.map((path) => ({ type: 'text', text: `[Image: source: ${path}]` })) } };
}

async function imageUrl(id: string, index: number, kind = 'user-prompt'): Promise<string> {
  const { body } = await call(`/sessions/${id}/log`);
  const found = body.entries.find((entry: { kind: string; images?: unknown[] }) => entry.kind === kind && (entry.images?.length ?? 0) > 0);
  if (found === undefined) {
    throw new Error(`the log has no ${kind} with images: ${JSON.stringify(body)}`);
  }
  return `/sessions/${id}/log/image?offset=${found.offset}&index=${index}`;
}

describe('GET /sessions/:sessionId/log/image: the bytes come from the transcript line', () => {
  it('answers the inline image with its type, size and base64', async () => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [imageLine(1, [block(PNG)])]);
    const answer = await call(await imageUrl(id, 0));
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({ ok: true, sessionId: id, image: { mediaType: 'image/png', bytes: Buffer.from(PNG, 'base64').length, dataBase64: PNG } });
  });

  it('serves each image of the message by its position', async () => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [imageLine(1, [block(PNG), block(JPEG, 'image/jpeg')])]);
    const second = await call(await imageUrl(id, 1));
    expect(second.body).toMatchObject({ ok: true, image: { mediaType: 'image/jpeg' } });
  });

  it('a queued message (promptSource queued) is served the same way', async () => {
    const id = putSession(box, process.pid);
    const line = imageLine(1, [block(PNG)]);
    line['promptSource'] = 'queued';
    writeLines(transcriptFile(box, id), [line]);
    const answer = await call(await imageUrl(id, 0));
    expect(answer.body).toMatchObject({ ok: true, image: { mediaType: 'image/png' } });
  });

  it('adds the source path the following meta line names for that image, as text only', async () => {
    const id = putSession(box, process.pid);
    const line = imageLine(1, [block(PNG), block(PNG)]);
    writeLines(transcriptFile(box, id), [line, sourceLine(line, ['temp\\claude\\abc\\s\\images\\1.png', 'temp\\claude\\abc\\s\\images\\2.png'])]);
    const second = await call(await imageUrl(id, 1));
    expect(second.body).toMatchObject({ ok: true, image: { sourcePath: 'temp\\claude\\abc\\s\\images\\2.png' } });
  });

  it('a meta line of another message gives no path', async () => {
    const id = putSession(box, process.pid);
    const line = imageLine(1, [block(PNG)]);
    const other = sourceLine(imageLine(2, []), ['x\\1.png']);
    writeLines(transcriptFile(box, id), [line, other]);
    const answer = await call(await imageUrl(id, 0));
    expect((answer.body as { image: Obj }).image).not.toHaveProperty('sourcePath');
  });

  it('a forged path is only text: control characters are removed and it is cut at 300 characters', () => {
    const forged = `a\\..\\..\\b\u0000\u001b[31m${'x'.repeat(400)}`;
    const parent = { uuid: 'u1' };
    const paths = sourcePathsOf({ type: 'user', isMeta: true, parentUuid: 'u1', message: { content: [{ type: 'text', text: `[Image: source: ${forged}]` }] } }, parent.uuid);
    expect(paths).toHaveLength(1);
    expect(paths[0]).not.toMatch(/[\u0000-\u001f]/);
    expect(paths[0]!.length).toBeLessThanOrEqual(300);
  });
});

describe('GET /sessions/:sessionId/log/image: what cannot be shown says why and what to do', () => {
  async function failure(blocks: Obj[], index = 0, lines: (line: Obj) => Obj[] = (line) => [line]) {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), lines(imageLine(1, blocks)));
    return call(await imageUrl(id, index));
  }

  it('a type that is not png, jpeg, gif or webp: 415 image-type-unsupported with the path when known', async () => {
    const answer = await failure([block(PNG, 'image/svg+xml')], 0, (line) => [line, sourceLine(line, ['img\\1.svg'])]);
    expect(answer.status).toBe(415);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'image-type-unsupported', message: expect.stringContaining('img\\1.svg'), hint: expect.any(String) } });
    expect(messageOf(answer.body)).toContain('image/svg+xml');
  });

  it('bytes that are not the declared type: 422 image-corrupt', async () => {
    const answer = await failure([block(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64'))]);
    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'image-corrupt' } });
  });

  it('a type declared png whose bytes are jpeg is refused too', async () => {
    const answer = await failure([block(JPEG)]);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'image-corrupt' } });
  });

  it('a block with no inline data (a url source): 422 image-no-data, no fetch of the url', async () => {
    const answer = await failure([{ type: 'image', source: { type: 'url', url: 'http://127.0.0.1:1/x.png' } }]);
    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'image-no-data' } });
  });

  it('no such image on the line: 404 image-not-found and a hint to reload the log', async () => {
    const answer = await failure([block(PNG)], 1);
    expect(answer.status).toBe(404);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'image-not-found', hint: expect.stringContaining('reload') } });
  });

  it('an offset that is not the start of a line is refused', async () => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [imageLine(1, [block(PNG)])]);
    const answer = await call(`/sessions/${id}/log/image?offset=7&index=0`);
    expect(answer.status).toBe(404);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'image-not-found' } });
  });

  it('a line that is not a user message (an assistant line) holds no image', async () => {
    const id = putSession(box, process.pid);
    const assistant = textLine(1, 'hello');
    ((assistant['message'] as { content: unknown[] })['content'] as unknown[]).push(block(PNG));
    writeLines(transcriptFile(box, id), [assistant]);
    const answer = await call(`/sessions/${id}/log/image?offset=0&index=0`);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'image-not-found' } });
  });

  it('an image inside a tool result is not served (only the images of the message itself)', async () => {
    const id = putSession(box, process.pid);
    const result = toolResultLine(1, 'toolu_1', 'x');
    ((result['message'] as { content: Obj[] })['content'][0] as Obj)['content'] = [block(PNG)];
    writeLines(transcriptFile(box, id), [result]);
    const answer = await call(`/sessions/${id}/log/image?offset=0&index=0`);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'image-not-found' } });
  });

  it('a line over 1 MiB is refused with entry-too-large', async () => {
    const id = putSession(box, process.pid);
    const file = transcriptFile(box, id);
    const head = JSON.stringify(userLine(1, 'first'));
    writeFileSync(file, `${head}\n${JSON.stringify(imageLine(2, [block('A'.repeat(1_100_000))]))}\n`);
    const answer = await call(`/sessions/${id}/log/image?offset=${Buffer.byteLength(head) + 1}&index=0`);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'entry-too-large' } });
  });

  it('a decoded image over the cap: 413 image-too-large with the size and the cap', () => {
    const big = Buffer.alloc(MAX_IMAGE_BYTES + 1);
    big[0] = 0x89;
    const found = checkImage({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: big.toString('base64') } }, 'img\\big.png');
    expect(found).toMatchObject({ ok: false, status: 413, code: 'image-too-large' });
    expect(found.ok ? '' : found.message).toContain('img\\big.png');
  });

  it('with no recorded path the message says so', async () => {
    const answer = await failure([block(PNG, 'image/bmp')]);
    expect(messageOf(answer.body)).toContain('records no source file');
  });
});

describe('GET /sessions/:sessionId/log/image: the request', () => {
  it.each([
    ['no offset', 'index=0'],
    ['an offset that is not a number', 'offset=abc&index=0'],
    ['a negative offset', 'offset=-1&index=0'],
    ['no index', 'offset=0'],
    ['an index that is not a number', 'offset=0&index=x'],
    ['an index over 99', 'offset=0&index=100'],
    ['a path where the offset goes', 'offset=C%3A%5CWindows%5Cwin.ini&index=0'],
  ])('%s: 400 bad-request with what to pass', async (_name, query) => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [imageLine(1, [block(PNG)])]);
    const answer = await call(`/sessions/${id}/log/image?${query}`);
    expect(answer.status).toBe(400);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'bad-request', hint: expect.stringContaining('log/image') } });
  });

  it.each(['00000000-0000-4000-8000-0000000fffff', '..%2F..%2Fetc%2Fpasswd', '..%5C..%5CWindows', 'C%3A%5CWindows'])('the session id %s is not in the registry: refused, no file read', async (id) => {
    const answer = await call(`/sessions/${id}/log/image?offset=0&index=0`);
    expect(answer.status).toBe(404);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'unknown-session' } });
  });

  it('ignores any extra parameter: a path, a file or a url in the query is never read', async () => {
    const id = putSession(box, process.pid);
    writeLines(transcriptFile(box, id), [imageLine(1, [block(PNG)])]);
    const url = `${await imageUrl(id, 0)}&path=C%3A%5CWindows%5Cwin.ini&file=..%2F..%2Fx.png&src=http%3A%2F%2F127.0.0.1%2Fx.png`;
    const answer = await call(url);
    expect(answer.body).toMatchObject({ ok: true, image: { dataBase64: PNG } });
  });
});

describe('GET /sessions/:sessionId/log/image: what the shell fetcher throws', () => {
  it('every refusal also has the top-level "message. hint" with the reason and the path, the one text the page can read (it throws nothing else)', async () => {
    const id = putSession(box, process.pid);
    const line = imageLine(1, [block(PNG, 'image/svg+xml')]);
    writeLines(transcriptFile(box, id), [line, sourceLine(line, ['temp\\claude\\abc\\images\\1.svg'])]);
    const answer = await call(await imageUrl(id, 0));
    const body = answer.body as { message: string; error: { hint: string } };
    expect(body.message).toContain('image/svg+xml');
    expect(body.message).toContain('temp\\claude\\abc\\images\\1.svg');
    expect(body.message).toContain(body.error.hint);
    const missing = await call(`/sessions/${id}/log/image?offset=7&index=0`);
    expect(missing.body).toMatchObject({ message: expect.stringContaining('reload') });
    const bad = await call(`/sessions/${id}/log/image?index=0`);
    expect(bad.body).toMatchObject({ message: expect.stringContaining('offset') });
  });
});
