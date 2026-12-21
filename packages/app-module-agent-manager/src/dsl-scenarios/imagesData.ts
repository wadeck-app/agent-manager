import type { ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import type { ImageOk, LogEntry } from '../commons/api.js';
import { markMessage } from '../commons/errorMarks.js';

/** The session of the scenario "log-images". */
export const IMAGES_ID = '00000000-0000-4000-8000-000000000081';

/** A 48x32 png (a colour gradient), the mock bytes of the readable images. */
const GRADIENT_PNG = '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';

const MINUTE = 60_000;
/** The offsets of the two messages that carry images (the mock route answers by offset and position). */
export const IMAGES_OFFSETS = { three: 300, queued: 500, held: 700 } as const;

const image = (bytes: number, mediaType = 'image/png') => ({ type: 'image' as const, mediaType, bytes });

function prompt(index: number, text: string, patch: Partial<Extract<LogEntry, { kind: 'user-prompt' }>> = {}): LogEntry {
  return { key: `p${index}`, offset: index * 100, timestamp: Date.now() - (20 - index) * MINUTE, kind: 'user-prompt', source: 'human', queued: false, isMeta: false, text, textTruncated: false, textBytes: text.length, images: [], ...patch };
}

function reply(index: number, text: string): LogEntry {
  return { key: `a${index}`, offset: index * 100, timestamp: Date.now() - (20 - index) * MINUTE, kind: 'assistant-text', messageId: `msg_${index}`, model: 'claude-sonnet-5-5', text, textTruncated: false, textBytes: text.length };
}

/** A message with 3 images (one readable, one the transcript no longer holds, one too large) and a queued message with one image. */
export function imagesEntries(): LogEntry[] {
  return [
    prompt(1, 'Here is the build of the page'),
    reply(2, 'Thanks, let me look at the three screenshots.'),
    prompt(3, '[Image #1] [Image #2] [Image #3] the three screenshots of the failing page', { images: [image(2971), image(18_000), image(9_437_184)] }),
    reply(4, 'The first one shows the problem; the other two are not readable here.'),
    prompt(5, '[Image #4] [Image #5] two more, sent while you were working', { queued: true, images: [image(2971), image(2971)] }),
    prompt(7, '[Image #6] this one never finishes loading', { images: [image(2971)] }),
  ];
}

/**
 * A refusal as the real route sends it (`shellErrors`): the nested error AND the top-level `message` ("message. hint", the code in front). The shell fetcher throws only that
 * top-level message: without it the page can only say "its error could not be read".
 */
const failure = (status: number, code: string, message: string, hint: string) => ({ status, body: { ok: false, message: markMessage(code, `${message.replace(/\.$/, '')}. ${hint}`), error: { code, message, hint } } });

/** The mock of GET /sessions/:id/log/image: the answer of each image of the two messages (a short delay, so the loading box can be seen). */
export function imagesHandler({ query }: ScenarioRequest) {
  const offset = Number(query.get('offset'));
  const index = Number(query.get('index'));
  // Held: the answer never comes, so the loading box stays on screen.
  if (offset === IMAGES_OFFSETS.held) {
    return new Promise<never>(() => undefined);
  }
  if (offset === IMAGES_OFFSETS.three && index === 1) {
    return {
      delayMs: 600,
      ...failure(404, 'image-not-found', 'The line at offset 300 of the transcript holds no image number 2 of a message. Claude Code recorded this source file for it: %TEMP%\\claude\\0a1b2c3d4e5f6a7b\\session\\images\\2.png (agent-manager never opens it)', 'The transcript may have been rewritten since the log was loaded: reload the log and try again.'),
    };
  }
  if (offset === IMAGES_OFFSETS.three && index === 2) {
    return {
      delayMs: 900,
      ...failure(413, 'image-too-large', 'This image is 9437184 bytes, over the 8388608 bytes the log shows. The transcript records no source file for it.', 'Open the file in an image viewer.'),
    };
  }
  const body: ImageOk = { ok: true, sessionId: IMAGES_ID, image: { mediaType: 'image/png', bytes: 2971, dataBase64: GRADIENT_PNG, sourcePath: `%TEMP%\\claude\\0a1b2c3d4e5f6a7b\\session\\images\\${index + 1}.png` } };
  return { delayMs: 300 + 300 * index, body };
}
