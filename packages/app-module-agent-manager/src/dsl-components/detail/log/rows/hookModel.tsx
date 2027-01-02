import { CodeBlock, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { firstLine, formatDuration } from '../frame/format.js';
import type { RowModel } from './rowModelTypes.js';

/** The attachment type of a hook that blocked (a Stop hook that sends the agent back to work). */
export const BLOCKING_HOOK = 'hook_blocking_error';

const HOOK_OUTCOME_TEXT: Record<Extract<LogEntry, { kind: 'hook' }>['outcome'], string> = {
  success: '',
  error: 'error (not blocking)',
  cancelled: 'cancelled',
  message: 'message',
  async: 'async response',
  other: 'unknown outcome',
};

/** A hook of Claude Code: a quiet collapsed row, read-only; the command, the exit code, the output and the errors are one click away. */
export function hookModel(entry: Extract<LogEntry, { kind: 'hook' }>): RowModel {
  const failed = entry.outcome === 'error' || entry.outcome === 'cancelled';
  const outcome = entry.attachmentType === BLOCKING_HOOK ? 'blocked' : HOOK_OUTCOME_TEXT[entry.outcome];
  const facts = [
    entry.command === undefined ? undefined : `Command: ${entry.command}`,
    entry.exitCode === undefined ? undefined : `Exit code: ${entry.exitCode}`,
    entry.timedOut === true ? `Timed out${entry.timeoutMs === undefined ? '' : ` after ${formatDuration(entry.timeoutMs)}`}` : undefined,
    // The raw ids and attachment types are Claude Code internals: a blocking error only says that the hook blocked (its text is the feedback row).
    entry.outcome === 'other' && entry.attachmentType !== BLOCKING_HOOK ? `Attachment type: ${entry.attachmentType}` : undefined,
  ].filter((fact): fact is string => fact !== undefined);
  // A hook opens when it has something to show beyond its name and outcome (already in the summary): a command, an exit code, an output, an error text.
  const hasMore = facts.length > 0 || entry.output !== undefined || entry.stderr !== undefined;
  return {
    key: entry.key,
    role: 'meta',
    icon: 'plug',
    label: 'Hook',
    summary: [entry.hookName, outcome, entry.output === undefined ? '' : firstLine(entry.output, 100)].filter((part) => part !== '').join(' - '),
    tone: failed ? 'error' : 'muted',
    expandable: hasMore,
    ...(entry.timestamp === undefined ? {} : { timestamp: entry.timestamp }),
    ...(entry.durationMs === undefined
      ? {}
      : {
          trailing: (
            <Text text={formatDuration(entry.durationMs)} size="xs" tone="muted" mono tabular />
          ),
        }),
    body: !hasMore
      ? null
      : () => (
          <VerticalStack gap="gap-1">
            {facts.length === 0 ? null : <Text text={facts.join('\n')} size="xs" tone="muted" wrap="anywhere" />}
            {entry.output === undefined ? null : (
              <CodeBlock text={entry.output} wrap maxHeight="15rem" copyable copyLabel="Copy output" />
            )}
            {entry.outputTruncated === true ? (
              <Text text={`Shortened: the output is cut at ${entry.output?.length} characters.`} size="xs" tone="muted" />
            ) : null}
            {entry.stderr === undefined ? null : (
              <CodeBlock text={entry.stderr} wrap maxHeight="15rem" copyable tone="danger" copyLabel="Copy error" />
            )}
            {entry.output === undefined && entry.stderr === undefined ? (
              <Text text="This hook printed nothing." size="xs" tone="muted" />
            ) : null}
          </VerticalStack>
        ),
  };
}
