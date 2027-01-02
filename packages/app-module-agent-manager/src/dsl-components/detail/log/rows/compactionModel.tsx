import { VerticalStack } from '@wadeck-app/dsl-ui';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { formatDuration } from '../frame/format.js';
import type { Row } from './grouping.js';
import type { RowModel } from './rowModelTypes.js';
import { SystemLine } from './systemModel.js';

const thousands = (tokens: number): string => `${Math.round(tokens / 1000)}k`;

/** "manual, 135k to 18k tokens, 48 s": what the boundary line says; every figure is left out when the line does not carry it. */
function compactionSummary(entries: readonly LogEntry[]): string {
  const boundary = entries.find((entry): entry is Extract<LogEntry, { kind: 'system-notice' }> => entry.kind === 'system-notice' && entry.noticeKind === 'compact-boundary');
  if (boundary === undefined) {
    return 'summary only (the boundary line is not loaded)';
  }
  const { compactPreTokens: before, compactPostTokens: after, compactDurationMs: took } = boundary;
  const tokens = before !== undefined && after !== undefined ? `${thousands(before)} to ${thousands(after)} tokens` : before !== undefined ? `${thousands(before)} tokens before` : undefined;
  return [boundary.compactTrigger ?? 'compacted', tokens, took === undefined ? undefined : formatDuration(took)].filter((part): part is string => part !== undefined).join(', ');
}

/**
 * ONE quiet row for a whole compaction (boundary, summary, /compact command with its caveat and output, model line, SessionStart:compact hook). The header says
 * the trigger and the size; every line it replaces is one click away, each in its own folded line, nothing is lost.
 */
export function describeCompaction(row: Extract<Row, { type: 'compaction' }>, describe: (entry: LogEntry) => RowModel): RowModel {
  const first = row.entries[0]!;
  return {
    key: row.key,
    role: 'meta',
    icon: 'server-cog',
    label: 'Compaction',
    summary: compactionSummary(row.entries),
    tone: 'muted',
    expandable: true,
    ...(first.timestamp === undefined ? {} : { timestamp: first.timestamp }),
    body: (context) => (
      <VerticalStack gap="gap-0" data-compaction-lines="">
        {row.entries.map((entry) => (
          <SystemLine key={entry.key} entry={entry} context={context} describe={describe} />
        ))}
      </VerticalStack>
    ),
  };
}
