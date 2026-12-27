import { afterEach, describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { ActivityAccumulator } from './activity.js';
import { TranscriptTailer } from '../read/tailer.js';
import type { Entry } from '../entries/types.js';
import { humanPrompt, jsonl, makeTempDir, removeDir, systemLine, writeText } from '../testFixtures.js';

// Shape of the real lines (verified on a real transcript, 2026-12-22): type user, message.role user, string content, isCompactSummary and
// isVisibleInTranscriptOnly true, no isMeta, no origin, no promptSource.
const SUMMARY = 'This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier part.\n\nSummary:\n1. Primary request: do the thing.';

function summaryLine(seconds: number, text: string = SUMMARY): Record<string, unknown> {
  const line = humanPrompt(seconds, text, { isCompactSummary: true, isVisibleInTranscriptOnly: true });
  delete line.origin;
  delete line.promptSource;
  delete line.turnOrigin;
  return line;
}

const dirs: string[] = [];
afterEach(() => {
  dirs.splice(0).forEach(removeDir);
});

async function read(lines: Record<string, unknown>[]): Promise<Entry[]> {
  const dir = makeTempDir();
  dirs.push(dir);
  const path = join(dir, 's.jsonl');
  writeText(path, jsonl(lines));
  return (await new TranscriptTailer().readNew(path)).entries;
}

describe('compaction summary line', () => {
  it('is its own kind of entry, not a user prompt, and keeps the full text', async () => {
    const entries = await read([humanPrompt(1, 'first question'), summaryLine(2), humanPrompt(3, 'next question')]);
    expect(entries.map((entry) => entry.kind)).toEqual(['user-prompt', 'compact-summary', 'user-prompt']);
    expect(entries[1]).toMatchObject({ kind: 'compact-summary', text: SUMMARY, textTruncated: false, textBytes: Buffer.byteLength(SUMMARY) });
  });

  it('keeps the uuid (anchor) and the timestamp like any entry', async () => {
    const line = summaryLine(2);
    const [entry] = await read([line]);
    expect(entry?.uuid).toBe(line.uuid);
    expect(entry?.timestamp).toBeDefined();
  });

  it('a very long summary is bounded like other texts', async () => {
    const [entry] = await read([summaryLine(1, `${SUMMARY}\n${'x'.repeat(300_000)}`)]);
    expect(entry).toMatchObject({ kind: 'compact-summary', textTruncated: true });
  });

  it('starts no turn', async () => {
    const entries = await read([humanPrompt(1, 'question'), summaryLine(2)]);
    const activity = new ActivityAccumulator();
    entries.forEach((entry) => activity.add(entry));
    expect(activity.summary().turnsCount).toBe(1);
  });

  it('only the flag counts: the same text typed by the person stays a user prompt', async () => {
    const entries = await read([humanPrompt(1, SUMMARY)]);
    expect(entries[0]?.kind).toBe('user-prompt');
  });
});

describe('compact_boundary line', () => {
  it('keeps the trigger and the token figures of compactMetadata (verified keys: trigger, preTokens, postTokens, durationMs)', async () => {
    const boundary = systemLine(1, 'compact_boundary', { content: 'Conversation compacted', level: 'info', compactMetadata: { trigger: 'manual', preTokens: 135052, postTokens: 18189, durationMs: 48173 } });
    const [entry] = await read([boundary]);
    expect(entry).toMatchObject({ kind: 'system-notice', noticeKind: 'compact-boundary', compactTrigger: 'manual', compactPreTokens: 135052, compactPostTokens: 18189, compactDurationMs: 48173 });
  });
});
