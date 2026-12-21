import { open } from 'node:fs/promises';
import { getErrorMessage } from '@wadeck-app/agent-manager-core';
import {
  DEFAULT_MAX_LINE_BYTES,
  LIMITS,
  mergeToolCallEntries,
  readRange,
  resolveProjectsDir,
  resultParts,
  stripAnsi,
  transcriptPath,
  type Entry,
  type ToolCallEntry,
  type WindowResult,
} from '@wadeck-app/agent-manager-core/transcript';
import type { EntryLimits, EntryOk } from '../commons/api.js';
import { CodedRequestError, fail, shaped } from './apiError.js';
import type { OwnedSource } from './daemon/ownedSource.js';
import { findSession } from './sessionLookup.js';
import { ok, queryValue, type RouteAnswer, type RouteKit, type RouteRequest } from './routeKit.js';

/** Characters of a full tool result the entry route sends; a longer one is cut there and keeps `resultPreviewTruncated: true`. */
export const FULL_RESULT_CHARS = 100_000;

/** What the route applies (see EntryLimits): the reader's caps for text and input, its own for the result. */
export const ENTRY_LIMITS: EntryLimits = { textChars: LIMITS.textChars, inputChars: LIMITS.inputChars, resultChars: FULL_RESULT_CHARS };

/** Bytes read per step while looking for the end of the line. */
const CHUNK_BYTES = 64 * 1024;

const KEY = /^(?:call:[A-Za-z0-9_.-]{1,128}|\d{1,15}\.\d{1,6})$/;
const OFFSET = /^\d{1,15}$/;

const NOT_FOUND_HINT = 'The transcript may have been rewritten since the log was loaded: reload the log and try again.';

function notFound(message: string): RouteAnswer {
  return fail(404, 'entry-not-found', message, NOT_FOUND_HINT);
}

function offsetOf(name: string, text: string | undefined, required: boolean): number | undefined {
  if (text === undefined) {
    if (required) {
      throw new CodedRequestError(400, 'bad-request', `'${name}' is required`, `Pass the ${name} of the entry of the log answer: GET /sessions/<id>/log/entry?key=<key>&offset=<offset>.`);
    }
    return undefined;
  }
  if (!OFFSET.test(text) || !Number.isSafeInteger(Number(text))) {
    throw new CodedRequestError(400, 'bad-request', `'${name}' must be a whole number of bytes, got '${text.slice(0, 40)}'`, `Use the ${name} of the entry of the log answer unchanged.`);
  }
  return Number(text);
}

/** The bytes of the line that starts at `offset` (newline included), or the failure to answer. Reads that line only, in chunks, never the rest of the file. */
export async function readLineAt(path: string, offset: number, what: string): Promise<Buffer | RouteAnswer> {
  const fh = await open(path, 'r');
  try {
    const { size } = await fh.stat();
    if (offset >= size) {
      return notFound(`The ${what} offset ${offset} is beyond the end of the transcript (${size} bytes)`);
    }
    if (offset > 0) {
      const before = Buffer.allocUnsafe(1);
      await fh.read(before, 0, 1, offset - 1);
      if (before[0] !== 10) {
        return notFound(`The ${what} offset ${offset} is not the start of a line of the transcript`);
      }
    }
    const chunks: Buffer[] = [];
    let total = 0;
    let position = offset;
    while (position < size) {
      const chunk = Buffer.allocUnsafe(Math.min(CHUNK_BYTES, size - position));
      const { bytesRead } = await fh.read(chunk, 0, chunk.length, position);
      if (bytesRead === 0) {
        break;
      }
      const newline = chunk.subarray(0, bytesRead).indexOf(10);
      const used = newline >= 0 ? newline + 1 : bytesRead;
      chunks.push(chunk.subarray(0, used));
      total += used;
      if (total - (newline >= 0 ? 1 : 0) > DEFAULT_MAX_LINE_BYTES) {
        return fail(200, 'entry-too-large', `The line of the ${what} (from offset ${offset}) is longer than ${DEFAULT_MAX_LINE_BYTES} bytes: the reader does not parse it, so its content cannot be served whole`, 'The log shows it as an oversize entry. Read the transcript file itself to see the content.');
      }
      if (newline >= 0) {
        return Buffer.concat(chunks);
      }
      position += bytesRead;
    }
    return notFound(`The line of the ${what} at offset ${offset} is not complete yet (still being written)`);
  } finally {
    await fh.close().catch(() => undefined);
  }
}

function windowFailure(window: WindowResult): RouteAnswer | undefined {
  const readProblem = window.error;
  if (readProblem === undefined) {
    return undefined;
  }
  const { code, message, hint } = readProblem;
  if (code === 'invalid-range' || code === 'misaligned') {
    return notFound(message);
  }
  return fail(200, 'transcript-unreadable', message, hint);
}

/** The text of the result of call `id` on a result line, not cut (ANSI stripped), or undefined when the line holds no result of that call. */
function resultTextOf(line: Buffer, id: string): string | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line.toString('utf8'));
  } catch {
    return undefined;
  }
  const message = parsed !== null && typeof parsed === 'object' ? Reflect.get(parsed, 'message') : undefined;
  const content: unknown = message !== null && typeof message === 'object' ? Reflect.get(message, 'content') : undefined;
  if (!Array.isArray(content)) {
    return undefined;
  }
  for (const block of content as unknown[]) {
    if (block !== null && typeof block === 'object' && Reflect.get(block, 'type') === 'tool_result' && Reflect.get(block, 'tool_use_id') === id) {
      return stripAnsi(resultParts(Reflect.get(block, 'content')).text);
    }
  }
  return undefined;
}

/** The entry of `key` on the line that starts at `offset`, built from that line alone. */
async function entryOnLine(path: string, offset: number, line: Buffer, key: string): Promise<Entry | RouteAnswer> {
  const window = await readRange(path, offset, offset + line.length);
  const failure = windowFailure(window);
  if (failure !== undefined) {
    return failure;
  }
  const found = mergeToolCallEntries(window.entries.filter((entry) => entry.key === key));
  return found[0] ?? notFound(`The line at offset ${offset} holds no entry '${key}'`);
}

export const isAnswer = (value: unknown): value is RouteAnswer => value !== null && typeof value === 'object' && 'status' in value && 'body' in value;

/** The call completed with its result (the line at `resultOffset`), the result text whole up to FULL_RESULT_CHARS. */
async function withResult(path: string, call: ToolCallEntry, offset: number, line: Buffer, resultOffset: number): Promise<ToolCallEntry | RouteAnswer> {
  const resultLine = resultOffset === offset ? line : await readLineAt(path, resultOffset, 'result');
  if (isAnswer(resultLine)) {
    return resultLine;
  }
  const text = resultTextOf(resultLine, call.id);
  if (text === undefined) {
    return notFound(`The line at the result offset ${resultOffset} holds no result of the call '${call.id}'`);
  }
  let merged = call;
  if (resultOffset !== offset) {
    const orphan = await entryOnLine(path, resultOffset, resultLine, call.key);
    if (isAnswer(orphan)) {
      return orphan;
    }
    merged = mergeToolCallEntries([call, orphan])[0] as ToolCallEntry;
  }
  const cut = text.length > FULL_RESULT_CHARS;
  return { ...merged, resultPreview: cut ? text.slice(0, FULL_RESULT_CHARS) : text, resultPreviewTruncated: cut };
}

/** GET /sessions/:sessionId/log/entry (see commons/api.ts): the whole content of one entry the log shortened. */
export function registerEntryRoute(kit: RouteKit, owned: OwnedSource): void {
  kit.route(
    'GET',
    '/sessions/:sessionId/log/entry',
    shaped(async (req: RouteRequest) => {
      const key = queryValue(req.query, 'key');
      if (key === undefined || !KEY.test(key)) {
        throw new CodedRequestError(400, 'bad-request', `'key' must be the key of an entry of the log ('<offset>.<n>' or 'call:<id>'), got '${(key ?? '').slice(0, 40)}'`, 'Pass the key of the entry of the log answer unchanged.');
      }
      const offset = offsetOf('offset', queryValue(req.query, 'offset'), true) as number;
      const resultOffset = offsetOf('resultOffset', queryValue(req.query, 'resultOffset'), false);
      if (!key.startsWith('call:') && key.split('.')[0] !== String(offset)) {
        throw new CodedRequestError(400, 'bad-request', `The key '${key}' does not belong to the line at offset ${offset}`, 'Pass the key and the offset of the same entry of the log answer.');
      }
      const found = await findSession(req.params?.['sessionId'], owned);
      if ('registryError' in found) {
        return fail(200, 'registry-unreadable', `The session registry cannot be read: ${found.registryError.message}`, found.registryError.hint);
      }
      const { session } = found;
      const located = await transcriptPath(session.cwd, session.sessionId, resolveProjectsDir(process.env));
      if (!located.ok) {
        const { code, message, fix } = located.error;
        if (code === 'not-found') {
          return notFound(`This session has no transcript: ${message}`);
        }
        return fail(200, 'transcript-unreadable', message, fix);
      }
      try {
        const line = await readLineAt(located.path, offset, 'entry');
        if (isAnswer(line)) {
          return line;
        }
        let entry = await entryOnLine(located.path, offset, line, key);
        if (isAnswer(entry)) {
          return entry;
        }
        if (entry.kind === 'tool-call' && resultOffset !== undefined) {
          const completed = await withResult(located.path, entry, offset, line, resultOffset);
          if (isAnswer(completed)) {
            return completed;
          }
          entry = completed;
        }
        const body: EntryOk = { ok: true, sessionId: session.sessionId, entry, limits: ENTRY_LIMITS };
        return ok(body);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          return notFound('The transcript file is gone');
        }
        return fail(200, 'transcript-unreadable', `Reading the transcript failed: ${getErrorMessage(error)}`, 'Check the file and its permissions, then retry; report it when it persists.');
      }
    }),
    { shellErrors: true },
  );
}
