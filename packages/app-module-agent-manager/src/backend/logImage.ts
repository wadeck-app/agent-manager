import { detectImageExt, type ImageExt } from '@wadeck-app/agent-manager-core/reply';

/** Largest decoded image the route serves (the log reader already skips a line over 1 MiB, so this is a second guard on the decoded size). */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/** The media types served, and the file type the first bytes must show for each. */
const EXT_BY_MEDIA_TYPE: Readonly<Record<string, ImageExt>> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };

/** Characters of a source path kept for display. */
const PATH_CHARS = 300;

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);

export interface ServedImage {
  mediaType: string;
  bytes: number;
  dataBase64: string;
}

export type ImageCheck = { ok: true; image: ServedImage } | { ok: false; status: number; code: string; message: string; hint: string };

/** The parsed JSON of a transcript line, or undefined when it is not a JSON object. */
export function parseLine(line: Buffer): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(line.toString('utf8'));
    return isRecord(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/** The `image` blocks of the message itself on a user line, in order (the images of a tool result are not part of it). */
export function imageBlocksOf(line: Record<string, unknown>): Record<string, unknown>[] {
  const content = isRecord(line['message']) ? line['message']['content'] : undefined;
  if (line['type'] !== 'user' || !Array.isArray(content)) {
    return [];
  }
  return content.filter((block): block is Record<string, unknown> => isRecord(block) && block['type'] === 'image');
}

/** Text only: no control character, at most PATH_CHARS characters. The path is never opened. */
function displayPath(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, PATH_CHARS);
}

/**
 * The source paths Claude Code wrote for the images of `imageLine`: the blocks `[Image: source: <path>]` of the line that follows it, only when that line is a meta
 * user line whose parent is the image line. The n-th block is taken as the path of the n-th image (observed: one block per image, in order).
 */
export function sourcePathsOf(next: Record<string, unknown>, imageLineUuid: string | undefined): string[] {
  const content = isRecord(next['message']) ? next['message']['content'] : undefined;
  if (next['type'] !== 'user' || next['isMeta'] !== true || imageLineUuid === undefined || next['parentUuid'] !== imageLineUuid || !Array.isArray(content)) {
    return [];
  }
  const paths: string[] = [];
  for (const block of content) {
    const text = isRecord(block) && block['type'] === 'text' && typeof block['text'] === 'string' ? block['text'] : undefined;
    const found = text === undefined ? null : /^\[Image: source: ([\s\S]*)\]$/.exec(text.trim());
    if (found !== null) {
      paths.push(displayPath(found[1] ?? ''));
    }
  }
  return paths;
}

/** What the person reads about where the image came from: the recorded path (text, not opened), or that none is recorded. */
function whereText(sourcePath: string | undefined): string {
  return sourcePath === undefined || sourcePath === '' ? 'The transcript records no source file for it.' : `Claude Code recorded this source file for it: ${sourcePath} (agent-manager never opens it).`;
}

/** Decodes and checks one `image` block: inline base64 only, an allowed type, the bytes of that type, a size under the cap. */
export function checkImage(block: Record<string, unknown>, sourcePath: string | undefined): ImageCheck {
  const source = isRecord(block['source']) ? block['source'] : {};
  const where = whereText(sourcePath);
  const mediaType = typeof source['media_type'] === 'string' ? source['media_type'] : 'unknown';
  const data = source['type'] === 'base64' && typeof source['data'] === 'string' ? source['data'] : undefined;
  if (data === undefined) {
    return { ok: false, status: 422, code: 'image-no-data', message: `This image is not stored in the transcript (its source is '${typeof source['type'] === 'string' ? source['type'] : 'unknown'}', not inline data). ${where}`, hint: 'Open the file named above yourself, or the original message in the terminal.' };
  }
  const expected = EXT_BY_MEDIA_TYPE[mediaType.toLowerCase()];
  if (expected === undefined) {
    return { ok: false, status: 415, code: 'image-type-unsupported', message: `This image has the type '${mediaType}', which is not shown (png, jpeg, gif and webp only). ${where}`, hint: 'Open the file in an image viewer, or convert it to png.' };
  }
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length > MAX_IMAGE_BYTES) {
    return { ok: false, status: 413, code: 'image-too-large', message: `This image is ${bytes.length} bytes, over the ${MAX_IMAGE_BYTES} bytes the log shows. ${where}`, hint: 'Open the file in an image viewer.' };
  }
  const actual = detectImageExt(bytes);
  if (actual !== expected) {
    return { ok: false, status: 422, code: 'image-corrupt', message: `The data of this image is not a ${expected} file (${actual === undefined ? 'unknown content' : `it looks like ${actual}`}), so it is not shown. ${where}`, hint: 'The transcript line may be damaged: reload the log, and report it when it persists.' };
  }
  return { ok: true, image: { mediaType: mediaType.toLowerCase(), bytes: bytes.length, dataBase64: data } };
}
