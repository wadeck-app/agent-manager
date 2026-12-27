import { open } from 'node:fs/promises';
import { getErrorMessage } from '#util/errors.js';
import { isRecord } from '../entries/text.js';

/*
 * What a resume of an EXTERNAL session needs and the registry does not hold (research/adopt-external.md): the folder, the model and the permission mode,
 * read from the transcript. The folder is the first `cwd` of the file, the model the last real assistant `message.model` (the placeholder `<synthetic>` of
 * Claude Code is skipped), the mode the last `permissionMode` of a `permission-mode` or user line. A fact that is not in the windows is `undefined`, never a default.
 */

export const RESUME_HEAD_BYTES = 64 * 1024;
export const RESUME_TAIL_BYTES = 1024 * 1024;

export interface ResumeFacts {
  cwd?: string;
  model?: string;
  permissionMode?: string;
}

export type ResumeFactsRead = { ok: true; facts: ResumeFacts } | { ok: false; reason: string };

function linesOf(buffer: Buffer, dropFirst: boolean, dropLast: boolean): string[] {
  const lines = buffer.toString('utf8').split('\n');
  if (dropFirst) {
    lines.shift();
  }
  if (dropLast) {
    lines.pop();
  }
  return lines.filter((line) => line.trim() !== '');
}

function parse(line: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(line);
    return isRecord(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

/** Reads the head and the tail of the file only (never the whole file). A file that cannot be read is a reason. */
export async function readResumeFacts(path: string): Promise<ResumeFactsRead> {
  let handle;
  try {
    handle = await open(path, 'r');
    const size = (await handle.stat()).size;
    const headLength = Math.min(size, RESUME_HEAD_BYTES);
    const head = Buffer.alloc(headLength);
    await handle.read(head, 0, headLength, 0);
    const tailStart = Math.max(0, size - RESUME_TAIL_BYTES);
    const tail = Buffer.alloc(size - tailStart);
    await handle.read(tail, 0, tail.length, tailStart);
    const facts: ResumeFacts = {};
    // The head may end inside a line (dropped when the file is longer than the window).
    for (const line of linesOf(head, false, size > headLength)) {
      const cwd = parse(line)?.['cwd'];
      if (typeof cwd === 'string' && cwd !== '') {
        facts.cwd = cwd;
        break;
      }
    }
    // The tail may start inside a line (dropped when it does not start at 0).
    for (const line of linesOf(tail, tailStart > 0, false).reverse()) {
      const entry = parse(line);
      if (entry === undefined) {
        continue;
      }
      if (facts.permissionMode === undefined && typeof entry['permissionMode'] === 'string' && entry['permissionMode'] !== '') {
        facts.permissionMode = entry['permissionMode'];
      }
      const message = entry['message'];
      if (facts.model === undefined && entry['type'] === 'assistant' && typeof message === 'object' && message !== null) {
        const model: unknown = Reflect.get(message, 'model');
        if (typeof model === 'string' && model !== '' && !model.startsWith('<')) {
          facts.model = model;
        }
      }
      if (facts.model !== undefined && facts.permissionMode !== undefined) {
        break;
      }
    }
    if (facts.cwd === undefined) {
      for (const line of linesOf(tail, tailStart > 0, false)) {
        const cwd = parse(line)?.['cwd'];
        if (typeof cwd === 'string' && cwd !== '') {
          facts.cwd = cwd;
          break;
        }
      }
    }
    return { ok: true, facts };
  } catch (error) {
    return { ok: false, reason: `the transcript ${path} cannot be read (${getErrorMessage(error)})` };
  } finally {
    await handle?.close();
  }
}
