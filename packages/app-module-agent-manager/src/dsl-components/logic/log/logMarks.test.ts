import { describe, expect, it } from 'vitest';
import type { LogEntry } from '#dsl-components/shared.js';
import type { Row } from '#dsl-components/detail/log/rows/grouping.js';
import { collectLogMarks, MARK_CAP, mergeMarks, MERGE_PX } from './logMarks.js';

const e = (value: Record<string, unknown>): LogEntry => ({ offset: 0, timestamp: 1000, uuid: 'u', ...value }) as unknown as LogEntry;
const entryRow = (entry: LogEntry): Row => ({ type: 'entry', key: entry.key, entry });
const prompt = (key: string, extra: Record<string, unknown> = {}) => e({ kind: 'user-prompt', key, source: 'human', queued: false, isMeta: false, text: 'hello there', images: [], ...extra });
const call = (key: string, status: string) => e({ kind: 'tool-call', key, id: key, name: 'Bash', status, inputSummary: 'npm test' });

describe('collectLogMarks: one mark per ROW, by the key the log draws it with', () => {
  it('marks your messages, the agent replies, failed calls, hook errors and compactions; nothing else', () => {
    const rows: Row[] = [
      entryRow(prompt('p1')),
      entryRow(prompt('p2', { source: 'peer' })),
      entryRow(e({ kind: 'assistant-text', key: 'a1', text: 'Done.' })),
      entryRow(call('c1', 'ok')),
      entryRow(call('c2', 'error')),
      entryRow(e({ kind: 'hook', key: 'h1', hookName: 'PreToolUse:Bash', outcome: 'error' })),
      entryRow(e({ kind: 'hook', key: 'h2', hookName: 'Stop', outcome: 'success' })),
      { type: 'compaction', key: 'compaction:b1', entries: [e({ kind: 'system-notice', key: 'b1', noticeKind: 'compact-boundary' })] },
    ];
    expect(collectLogMarks(rows).map((mark) => [mark.key, mark.kind])).toEqual([
      ['p1', 'user'],
      ['a1', 'reply'],
      ['c2', 'error'],
      ['h1', 'error'],
      ['compaction:b1', 'compaction'],
    ]);
  });

  it('a group of calls is one error mark when one call failed; a system row when one hook failed', () => {
    const rows: Row[] = [
      { type: 'group', key: 'group:g1', calls: [call('g1', 'ok'), call('g2', 'error')] as never },
      { type: 'group', key: 'group:g3', calls: [call('g3', 'ok'), call('g4', 'ok')] as never },
      { type: 'system', key: 's1', entries: [e({ kind: 'hook', key: 's1', hookName: 'Stop', outcome: 'error' })] as never },
    ];
    expect(collectLogMarks(rows).map((mark) => [mark.key, mark.kind])).toEqual([
      ['group:g1', 'error'],
      ['s1', 'error'],
    ]);
  });

  it('carries the time and a short text for the tooltip', () => {
    const [user, error] = collectLogMarks([entryRow(prompt('p1', { text: 'fix\nthe  build' })), entryRow(call('c1', 'error'))]);
    expect(user).toMatchObject({ at: 1000, text: 'fix the build' });
    expect(error!.text).toBe('Bash failed: npm test');
  });
});

const mark = (key: string, kind: 'user' | 'reply' | 'error' | 'compaction', fraction: number) => ({ mark: { key, kind, text: key }, fraction });

describe('mergeMarks: marks closer than 6 px are one', () => {
  const track = 600;

  it('keeps marks that are far enough apart', () => {
    expect(mergeMarks([mark('a', 'user', 0.1), mark('b', 'user', 0.2)], track)).toHaveLength(2);
  });

  it('merges neighbours within MERGE_PX of the first of the group (not chained)', () => {
    expect(MERGE_PX).toBe(6);
    const step = 4 / track;
    // 0, 4, 8, 12 px: the first group takes 0 and 4 (8 is 8 px from the start), the next starts at 8.
    const groups = mergeMarks([0, 1, 2, 3].map((index) => mark(`m${index}`, 'user', index * step)), track);
    expect(groups.map((group) => group.total)).toEqual([2, 2]);
  });

  it('is drawn at the first mark, jumps to it, and takes the colour of the highest-priority kind', () => {
    const [group] = mergeMarks([mark('a', 'reply', 0.5), mark('b', 'compaction', 0.5005), mark('c', 'error', 0.501), mark('d', 'user', 0.5012)], track);
    expect(group).toMatchObject({ key: 'a', fraction: 0.5, kind: 'error', total: 4 });
    expect(group!.counts).toEqual({ reply: 1, compaction: 1, error: 1, user: 1 });
  });

  it('a lone mark stays itself (its text is kept for the tooltip)', () => {
    const [group] = mergeMarks([mark('a', 'user', 0.3)], track);
    expect(group).toMatchObject({ total: 1, kind: 'user', single: { key: 'a' } });
  });

  it('sorts by position whatever the input order', () => {
    expect(mergeMarks([mark('b', 'user', 0.8), mark('a', 'user', 0.1)], track).map((group) => group.key)).toEqual(['a', 'b']);
  });

  it('without a layout (track height 0) nothing merges: never a division by zero', () => {
    expect(mergeMarks([mark('a', 'user', 0.1), mark('b', 'user', 0.1)], 0)).toHaveLength(2);
  });

  it('over the cap, the groups merge more (never more than MARK_CAP drawn)', () => {
    expect(MARK_CAP).toBe(200);
    const many = Array.from({ length: 1000 }, (_, index) => mark(`m${index}`, 'user', index / 1000));
    const groups = mergeMarks(many, 6000);
    expect(groups.length).toBeLessThanOrEqual(MARK_CAP);
    expect(groups.reduce((sum, group) => sum + group.total, 0)).toBe(1000);
  });
});
