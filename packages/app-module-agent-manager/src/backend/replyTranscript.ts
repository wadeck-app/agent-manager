import type { ReplyTranscriptEntry } from '@wadeck-app/agent-manager-core/reply';
import type { Entry } from '@wadeck-app/agent-manager-core/transcript';

/** The entry of the delivery-state reader for one transcript entry of the tailer. */
export function toTranscriptEntry(entry: Entry): ReplyTranscriptEntry {
  const timestamp = entry.kind === 'tool-call' ? (entry.startedAt ?? entry.timestamp) : entry.timestamp;
  const base = timestamp === undefined ? {} : { timestamp };
  switch (entry.kind) {
    case 'user-prompt':
      return { type: 'user', ...base, message: { content: entry.text }, ...(entry.originKind === undefined && entry.originMsgId === undefined ? {} : { origin: { ...(entry.originKind === undefined ? {} : { kind: entry.originKind }), ...(entry.originMsgId === undefined ? {} : { msg_id: entry.originMsgId }) } }) };
    case 'queue-operation':
      return { type: 'queue-operation', operation: entry.operation, content: entry.contentPreview ?? '', ...base };
    case 'assistant-text':
    case 'thinking':
    case 'tool-call':
      return { type: 'assistant', ...base };
    case 'system-notice':
    case 'compact-summary':
    case 'hook':
    case 'model-info':
    case 'model-change':
    case 'usage':
    case 'fork-ref':
    case 'unknown':
    case 'unparsable':
    case 'oversize':
      return { type: entry.kind, ...base };
    default: {
      // Compile-time exhaustiveness: a new kind of the tailer is a type error here, never again a runtime failure of the reply status.
      const unmapped: never = entry;
      throw new Error(`Unknown transcript entry kind ${String((unmapped as { kind: unknown }).kind)}`);
    }
  }
}
