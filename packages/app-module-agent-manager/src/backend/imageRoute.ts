import { getErrorMessage } from '@wadeck-app/agent-manager-core';
import { resolveProjectsDir, transcriptPath } from '@wadeck-app/agent-manager-core/transcript';
import type { ImageOk } from '../commons/api.js';
import { CodedRequestError, fail, shaped } from './apiError.js';
import type { OwnedSource } from './daemon/ownedSource.js';
import { isAnswer, readLineAt } from './entryRoute.js';
import { checkImage, imageBlocksOf, parseLine, sourcePathsOf } from './logImage.js';
import { ok, queryValue, type RouteKit, type RouteRequest } from './routeKit.js';
import { findSession } from './sessionLookup.js';

/** Most images one message can carry that the route addresses (the composer takes far fewer). */
const MAX_INDEX = 99;

const USAGE = 'Pass the offset of the message and the position of the image from the log answer: GET /sessions/<id>/log/image?offset=<offset>&index=<n>.';

function wholeNumber(name: string, text: string | undefined, max: number): number {
  if (text === undefined) {
    throw new CodedRequestError(400, 'bad-request', `'${name}' is required`, USAGE);
  }
  if (!/^\d{1,15}$/.test(text) || Number(text) > max) {
    throw new CodedRequestError(400, 'bad-request', `'${name}' must be a whole number from 0 to ${max}, got '${text.slice(0, 40)}'`, USAGE);
  }
  return Number(text);
}

const NOT_FOUND_HINT = 'The transcript may have been rewritten since the log was loaded: reload the log and try again.';

/**
 * GET /sessions/:sessionId/log/image?offset=<offset>&index=<n> (see commons/api.ts, ImageOk): one image of a user message, from the transcript line at `offset`.
 * The bytes are the inline base64 of that line: no path of the disk is ever read or opened, whatever the transcript says (threat-model T-36).
 */
export function registerImageRoute(kit: RouteKit, owned: OwnedSource): void {
  kit.route(
    'GET',
    '/sessions/:sessionId/log/image',
    shaped(async (req: RouteRequest) => {
      const offset = wholeNumber('offset', queryValue(req.query, 'offset'), Number.MAX_SAFE_INTEGER);
      const index = wholeNumber('index', queryValue(req.query, 'index'), MAX_INDEX);
      const found = await findSession(req.params?.['sessionId'], owned);
      if ('registryError' in found) {
        return fail(200, 'registry-unreadable', `The session registry cannot be read: ${found.registryError.message}`, found.registryError.hint);
      }
      const { session } = found;
      const located = await transcriptPath(session.cwd, session.sessionId, resolveProjectsDir(process.env));
      if (!located.ok) {
        const { code, message, fix } = located.error;
        return code === 'not-found' ? fail(404, 'image-not-found', `This session has no transcript: ${message}`, NOT_FOUND_HINT) : fail(200, 'transcript-unreadable', message, fix);
      }
      try {
        const line = await readLineAt(located.path, offset, 'image');
        if (isAnswer(line)) {
          // The helper words its refusals for a log entry: an image line says the same in its own code.
          const refusal = (line.body as { error?: { code: string; message: string; hint: string } }).error;
          return refusal === undefined || refusal.code !== 'entry-not-found' ? line : fail(404, 'image-not-found', refusal.message, refusal.hint);
        }
        const parsed = parseLine(line);
        const block = parsed === undefined ? undefined : imageBlocksOf(parsed)[index];
        if (parsed === undefined || block === undefined) {
          return fail(404, 'image-not-found', `The line at offset ${offset} of the transcript holds no image number ${index + 1} of a message`, NOT_FOUND_HINT);
        }
        // The line after it may name the source file of each image: text for the message of an error, never opened.
        const next = await readLineAt(located.path, offset + line.length, 'image source');
        const nextParsed = isAnswer(next) ? undefined : parseLine(next);
        const uuid = typeof parsed['uuid'] === 'string' ? parsed['uuid'] : undefined;
        const sourcePath = nextParsed === undefined ? undefined : sourcePathsOf(nextParsed, uuid)[index];
        const checked = checkImage(block, sourcePath);
        if (!checked.ok) {
          return fail(checked.status, checked.code, checked.message, checked.hint);
        }
        const body: ImageOk = { ok: true, sessionId: session.sessionId, image: { ...checked.image, ...(sourcePath === undefined || sourcePath === '' ? {} : { sourcePath }) } };
        return ok(body);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          return fail(404, 'image-not-found', 'The transcript file is gone', NOT_FOUND_HINT);
        }
        return fail(200, 'transcript-unreadable', `Reading the transcript failed: ${getErrorMessage(error)}`, 'Check the file and its permissions, then retry; report it when it persists.');
      }
    }),
    { shellErrors: true },
  );
}
