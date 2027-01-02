import type { LogEntry } from '#dsl-components/detail/deps.js';

type QueueEntry = Extract<LogEntry, { kind: 'queue-operation' }>;

/**
 * The queue lines of the transcript, paired: an `enqueue` is followed later by a `dequeue` (the oldest queued item becomes a turn; it carries no text) or by a
 * `remove` with the same text and the reason absorbed_mid_turn (the running turn read it). The enqueue then carries the state (`queueState`) and the line that
 * closed it is not drawn: one row per queued message, with what happened to it. Only the person's messages and the ones of another session are folded;
 * task notifications keep their plain lines (they still take their place in the queue, so a dequeue pairs with the right item).
 * A remove or a dequeue whose enqueue is not in the list stays visible: nothing is hidden by guesswork.
 */
export function markQueue(entries: readonly LogEntry[]): LogEntry[] {
  const open: QueueEntry[] = [];
  const state = new Map<string, 'waiting' | 'absorbed' | 'started'>();
  const hidden = new Set<string>();
  for (const entry of entries) {
    if (entry.kind !== 'queue-operation') {
      continue;
    }
    if (entry.operation === 'enqueue') {
      open.push(entry);
      state.set(entry.key, 'waiting');
    } else if (entry.operation === 'dequeue') {
      const head = open.shift();
      if (head !== undefined && foldable(head)) {
        state.set(head.key, 'started');
        hidden.add(entry.key);
      }
    } else if (entry.operation === 'remove') {
      const index = open.findIndex((candidate) => candidate.contentPreview === entry.contentPreview && entry.contentPreview !== undefined);
      if (index >= 0) {
        const [match] = open.splice(index, 1);
        if (match !== undefined && foldable(match)) {
          state.set(match.key, entry.reason === 'absorbed_mid_turn' ? 'absorbed' : 'started');
          hidden.add(entry.key);
        }
      }
    }
  }
  return entries
    .filter((entry) => !hidden.has(entry.key))
    .map((entry) => (entry.kind === 'queue-operation' && foldable(entry) && state.has(entry.key) ? { ...entry, queueState: state.get(entry.key)! } : entry));
}

function foldable(entry: QueueEntry): boolean {
  return entry.operation === 'enqueue' && (entry.contentKind === 'text' || entry.contentKind === 'cross-session-message');
}
