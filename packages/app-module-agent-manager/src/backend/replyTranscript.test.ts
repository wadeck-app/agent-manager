import type { Entry, EntryKind } from '@wadeck-app/agent-manager-core/transcript';
import { describe, expect, it } from 'vitest';
import { toTranscriptEntry } from './replyTranscript.js';

// One entry of every kind the tailer can produce: the record type makes a new kind a compile error here, so the reply status can never again fail on a kind nobody mapped
// (seen live 2026-12-06: "Unknown transcript entry kind hook" after a resume, the reply status of the session could not be read).
const base = { key: 'k', offset: 0, timestamp: 1_700_000_000_000 };
const ENTRY_OF_KIND: Record<EntryKind, Entry> = {
  'user-prompt': { ...base, kind: 'user-prompt', text: 'hello' } as Entry,
  'assistant-text': { ...base, kind: 'assistant-text', text: 'hi' } as Entry,
  thinking: { ...base, kind: 'thinking' } as Entry,
  'tool-call': { ...base, kind: 'tool-call' } as Entry,
  'system-notice': { ...base, kind: 'system-notice' } as Entry,
  'compact-summary': { ...base, kind: 'compact-summary' } as Entry,
  hook: { ...base, kind: 'hook', hookEvent: 'SessionStart', hookName: 'SessionStart:resume', outcome: 'success', attachmentType: 'hook_success' } as Entry,
  'queue-operation': { ...base, kind: 'queue-operation', operation: 'enqueue' } as Entry,
  usage: { ...base, kind: 'usage' } as Entry,
  'model-info': { ...base, kind: 'model-info' } as Entry,
  'model-change': { ...base, kind: 'model-change' } as Entry,
  'fork-ref': { ...base, kind: 'fork-ref' } as Entry,
  unknown: { ...base, kind: 'unknown' } as Entry,
  unparsable: { ...base, kind: 'unparsable' } as Entry,
  oversize: { ...base, kind: 'oversize' } as Entry,
};

describe('toTranscriptEntry', () => {
  it.each(Object.keys(ENTRY_OF_KIND) as EntryKind[])('maps an entry of kind %s without throwing, keeping its timestamp', (kind) => {
    const mapped = toTranscriptEntry(ENTRY_OF_KIND[kind]);
    expect(typeof mapped.type).toBe('string');
    expect(mapped.timestamp).toBe(1_700_000_000_000);
  });

  it('only a user prompt and a queue operation carry what the delivery state reads; a hook, a model line and the rest are neutral lines', () => {
    expect(toTranscriptEntry(ENTRY_OF_KIND['user-prompt']).type).toBe('user');
    expect(toTranscriptEntry(ENTRY_OF_KIND['queue-operation']).type).toBe('queue-operation');
    for (const kind of ['hook', 'model-info', 'model-change'] as const) {
      const mapped = toTranscriptEntry(ENTRY_OF_KIND[kind]);
      expect(mapped.type).toBe(kind);
      expect(mapped.message).toBeUndefined();
    }
  });
});
