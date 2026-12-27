import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { removeDir } from '../testing/testFixtures.js';
import { readResumeFacts, RESUME_TAIL_BYTES } from './resumeFacts.js';
import { assistantLine, humanPrompt, jsonl, textBlock } from './testFixtures.js';
import type { Obj } from './testFixtures.js';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    removeDir(dir);
  }
});

function file(lines: unknown[] | string): string {
  const dir = mkdtempSync(join(tmpdir(), 'agent-manager-resume-facts-'));
  dirs.push(dir);
  const path = join(dir, 's.jsonl');
  writeFileSync(path, typeof lines === 'string' ? lines : jsonl(lines as never));
  return path;
}

const modelLine = (model: string): Obj => {
  const line = assistantLine(2, 'm1', 0, textBlock('hi'));
  return { ...line, message: { ...(line['message'] as Obj), model } };
};

describe('readResumeFacts', () => {
  it('reads the folder, the LAST real model and the LAST permission mode', async () => {
    const path = file([humanPrompt(1, 'a'), modelLine('claude-haiku-4-5'), { type: 'permission-mode', permissionMode: 'plan', sessionId: 'x' }, modelLine('claude-sonnet-5-5'), { type: 'permission-mode', permissionMode: 'acceptEdits', sessionId: 'x' }, modelLine('<synthetic>')]);
    expect(await readResumeFacts(path)).toEqual({ ok: true, facts: { cwd: '/work/shop', model: 'claude-sonnet-5-5', permissionMode: 'acceptEdits' } });
  });

  it('leaves the model out when no assistant line says it (no default)', async () => {
    const path = file([humanPrompt(1, 'a')]);
    const read = await readResumeFacts(path);
    expect(read).toEqual({ ok: true, facts: { cwd: '/work/shop', permissionMode: 'default' } });
  });

  it('ignores a torn first line of the tail window and a line that is not JSON', async () => {
    const padding = `${JSON.stringify({ type: 'user', pad: 'x'.repeat(RESUME_TAIL_BYTES) })}\n`;
    const path = file(`${JSON.stringify({ cwd: '/head/folder' })}\n${padding}not json\n${JSON.stringify({ type: 'permission-mode', permissionMode: 'default' })}\n`);
    expect(await readResumeFacts(path)).toEqual({ ok: true, facts: { cwd: '/head/folder', permissionMode: 'default' } });
  });

  it('says why a missing file cannot be read', async () => {
    const read = await readResumeFacts(join(tmpdir(), 'agent-manager-no-such-transcript.jsonl'));
    expect(read.ok).toBe(false);
    expect(read.ok === false && read.reason).toContain('cannot be read');
  });
});
