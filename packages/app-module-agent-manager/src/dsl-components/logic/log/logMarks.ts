import type { Row } from '#dsl-components/detail/log/rows/grouping.js';
import type { LogEntry } from '#dsl-components/shared.js';
import { toolLabel } from '#dsl-components/detail/log/tools/toolChips.js';
import { isHumanPrompt, oneLine } from './myMessages.js';
import type { MarkKind } from './logMarkPrefs.js';

/*
 * The marks of the log scrollbar. Pure: `collectLogMarks` reads the ROWS the log draws (so a mark has the key of a row that exists, a filtered or folded entry is
 * not marked, a group of calls is one mark), `mergeMarks` makes the marks that are closer than MERGE_PX on the track one.
 */

export interface LogMark {
  /** The `data-row-key` of the row of the log. */
  key: string;
  kind: MarkKind;
  /** When (epoch ms), absent without a timestamp. */
  at?: number;
  /** One line for the tooltip. */
  text: string;
}

const TEXT_CHARS = 400;

const at = (entry: LogEntry): { at?: number } => (entry.timestamp === undefined ? {} : { at: entry.timestamp });

function ofEntry(key: string, entry: LogEntry): LogMark | undefined {
  if (entry.kind === 'user-prompt') {
    const text = isHumanPrompt(entry);
    return text === undefined ? undefined : { key, kind: 'user', ...at(entry), text: oneLine(text, TEXT_CHARS) };
  }
  if (entry.kind === 'assistant-text') {
    return { key, kind: 'reply', ...at(entry), text: oneLine(entry.text, TEXT_CHARS) };
  }
  if (entry.kind === 'tool-call' && entry.status === 'error') {
    return { key, kind: 'error', ...at(entry), text: oneLine(`${toolLabel(entry)} failed${entry.inputSummary === '' ? '' : `: ${entry.inputSummary}`}`, TEXT_CHARS) };
  }
  if (entry.kind === 'hook' && entry.outcome === 'error') {
    return { key, kind: 'error', ...at(entry), text: `Hook ${entry.hookName} failed` };
  }
  return undefined;
}

/** The marks of the rows, in log order: your messages, agent replies, failed calls and hooks, compactions. One mark per row. */
export function collectLogMarks(rows: readonly Row[]): LogMark[] {
  const marks: LogMark[] = [];
  for (const row of rows) {
    let mark: LogMark | undefined;
    switch (row.type) {
      case 'entry':
        mark = ofEntry(row.key, row.entry);
        break;
      case 'group': {
        const failed = row.calls.find((call) => call.status === 'error');
        mark = failed === undefined ? undefined : ofEntry(row.key, failed);
        break;
      }
      case 'system': {
        const failed = row.entries.find((entry) => entry.kind === 'hook' && entry.outcome === 'error');
        mark = failed === undefined ? undefined : ofEntry(row.key, failed);
        break;
      }
      case 'compaction':
        mark = { key: row.key, kind: 'compaction', ...(row.entries[0] === undefined ? {} : at(row.entries[0])), text: 'Compaction' };
        break;
    }
    if (mark !== undefined) {
      marks.push(mark);
    }
  }
  return marks;
}

/** Marks closer than this on the track (px) are drawn as one. */
export const MERGE_PX = 6;
/** Most marks drawn: past it the merge distance doubles until it fits. */
export const MARK_CAP = 200;

export interface PlacedMark {
  mark: LogMark;
  /** 0 to 1 on the log. */
  fraction: number;
}

export interface MarkGroup {
  /** The first mark: where the group is drawn and where a click goes. */
  key: string;
  fraction: number;
  /** The kind of highest priority of the group: its colour. */
  kind: MarkKind;
  total: number;
  counts: Partial<Record<MarkKind, number>>;
  /** The mark itself when the group holds only one (its text and time fill the tooltip). */
  single?: LogMark;
}

function groupBy(sorted: readonly PlacedMark[], distance: number): MarkGroup[] {
  const groups: MarkGroup[] = [];
  let start = 0;
  let current: { first: PlacedMark; members: PlacedMark[] } | undefined;
  const close = (): void => {
    if (current === undefined) {
      return;
    }
    const counts: Partial<Record<MarkKind, number>> = {};
    for (const { mark } of current.members) {
      counts[mark.kind] = (counts[mark.kind] ?? 0) + 1;
    }
    const kind = RANK.find((candidate) => counts[candidate] !== undefined) ?? current.first.mark.kind;
    groups.push({ key: current.first.mark.key, fraction: current.first.fraction, kind, total: current.members.length, counts, ...(current.members.length === 1 ? { single: current.first.mark } : {}) });
    current = undefined;
  };
  for (const placed of sorted) {
    if (current !== undefined && placed.fraction - start <= distance) {
      current.members.push(placed);
    } else {
      close();
      start = placed.fraction;
      current = { first: placed, members: [placed] };
    }
  }
  close();
  return groups;
}

/** Colour priority when marks merge: error, compaction, your message, agent reply. */
const RANK: readonly MarkKind[] = ['error', 'compaction', 'user', 'reply'];

/**
 * Sorted by position, a mark within MERGE_PX of the FIRST mark of a group joins it. Without a track height (no layout) nothing merges. Over MARK_CAP groups the
 * distance doubles until they fit.
 */
export function mergeMarks(placed: readonly PlacedMark[], trackHeight: number): MarkGroup[] {
  const sorted = [...placed].sort((a, b) => a.fraction - b.fraction);
  if (trackHeight <= 0) {
    return groupBy(sorted, -1);
  }
  let px = MERGE_PX;
  let groups = groupBy(sorted, px / trackHeight);
  while (groups.length > MARK_CAP && px < trackHeight) {
    px *= 2;
    groups = groupBy(sorted, px / trackHeight);
  }
  return groups;
}

/** The kinds present in a group, highest priority first (the order of the count lines of the tooltip). */
export function kindsOf(group: MarkGroup): MarkKind[] {
  return RANK.filter((kind) => group.counts[kind] !== undefined);
}
