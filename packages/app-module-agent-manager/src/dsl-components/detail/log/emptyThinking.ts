import type { LogEntry } from '../deps.js';

/**
 * The ways to draw the thinking blocks that hold no text (todo #245), the options of the A/B test `empty-thinking` in the dock. The transcript keeps only a
 * signature for most of them, so each drew a row saying "The transcript keeps no text for this thinking block."; the user finds that noise.
 */
export const EMPTY_THINKING_VARIANTS = [
  { id: 'current', label: 'V0 Current', hint: 'Today: one row per block, "Thinking" and the sentence that the transcript keeps no text.' },
  { id: 'hidden', label: 'V1 Hidden', hint: 'Blocks with no text are not drawn at all. Blocks with text stay.' },
  { id: 'bare', label: 'V2 Bare', hint: 'One row per block: the brain, "Thinking" and the duration. No sentence.' },
  { id: 'folded', label: 'V3 Folded', hint: 'Consecutive blocks with no text are one row: "Thinking x3" and the total time.' },
  { id: 'tooltip', label: 'V4 Tooltip', hint: 'Like Bare, and the explanation (the transcript keeps no text) is in the tooltip of the row.' },
] as const;

export type EmptyThinkingVariant = (typeof EMPTY_THINKING_VARIANTS)[number]['id'];

/** What the page shows until the dock chooses another (and what every test without the dock sees). */
export const DEFAULT_EMPTY_THINKING_VARIANT: EmptyThinkingVariant = 'current';

type Thinking = Extract<LogEntry, { kind: 'thinking' }>;

const isEmpty = (entry: LogEntry): entry is Thinking => entry.kind === 'thinking' && entry.text === '';

/** The entries as the chosen variant draws them: dropped, marked (`emptyStyle`, read by describeEntry) or folded. A block with text is never touched. */
export function shapeEmptyThinking(entries: readonly LogEntry[], variant: EmptyThinkingVariant): LogEntry[] {
  if (variant === 'current') {
    return [...entries];
  }
  if (variant === 'hidden') {
    return entries.filter((entry) => !isEmpty(entry));
  }
  if (variant === 'bare' || variant === 'tooltip') {
    return entries.map((entry) => (isEmpty(entry) ? { ...entry, emptyStyle: { count: 1, totalMs: entry.durationMs ?? 0, tip: variant === 'tooltip' } } : entry));
  }
  const out: LogEntry[] = [];
  for (const entry of entries) {
    const last = out[out.length - 1];
    if (isEmpty(entry) && last !== undefined && isEmpty(last) && last.emptyStyle !== undefined) {
      out[out.length - 1] = { ...last, emptyStyle: { count: last.emptyStyle.count + 1, totalMs: last.emptyStyle.totalMs + (entry.durationMs ?? 0), tip: false } };
    } else if (isEmpty(entry)) {
      out.push({ ...entry, emptyStyle: { count: 1, totalMs: entry.durationMs ?? 0, tip: false } });
    } else {
      out.push(entry);
    }
  }
  return out;
}
