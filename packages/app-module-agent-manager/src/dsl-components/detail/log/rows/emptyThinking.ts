import type { LogEntry } from '#dsl-components/detail/deps.js';

type Thinking = Extract<LogEntry, { kind: 'thinking' }>;

const isEmpty = (entry: LogEntry): entry is Thinking => entry.kind === 'thinking' && entry.text === '';

/**
 * The transcript keeps only a signature for most thinking blocks, so they hold no text (todo #245). Consecutive blocks with no text become one row
 * ("Thinking x3" and the total time, `fold` read by describeEntry). A block with text is never touched.
 */
export function foldEmptyThinking(entries: readonly LogEntry[]): LogEntry[] {
  const out: LogEntry[] = [];
  for (const entry of entries) {
    const last = out[out.length - 1];
    if (isEmpty(entry) && last !== undefined && isEmpty(last) && last.fold !== undefined) {
      out[out.length - 1] = { ...last, fold: { count: last.fold.count + 1, totalMs: last.fold.totalMs + (entry.durationMs ?? 0) } };
    } else if (isEmpty(entry)) {
      out.push({ ...entry, fold: { count: 1, totalMs: entry.durationMs ?? 0 } });
    } else {
      out.push(entry);
    }
  }
  return out;
}
