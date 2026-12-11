import { Webhook } from 'lucide-react';
import type { LogEntry } from '../deps.js';
import { firstLine, formatDuration } from './format.js';
import { LOG_META, LOG_MONO } from './sizes.js';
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
    icon: Webhook,
    iconClass: failed ? 'text-hue-red' : 'text-muted',
    label: 'Hook',
    summary: [entry.hookName, outcome, entry.output === undefined ? '' : firstLine(entry.output, 100)].filter((part) => part !== '').join(' - '),
    tone: failed ? 'error' : 'muted',
    expandable: hasMore,
    ...(entry.timestamp === undefined ? {} : { timestamp: entry.timestamp }),
    ...(entry.durationMs === undefined ? {} : { trailing: <span className={`${LOG_META} tabular-nums text-muted`}>{formatDuration(entry.durationMs)}</span> }),
    body: !hasMore ? null : () => (
      <div className="flex flex-col gap-1">
        {facts.length === 0 ? null : <p className={`${LOG_META} whitespace-pre-wrap break-words text-muted`}>{facts.join('\n')}</p>}
        {entry.output === undefined ? null : <pre className={`max-h-60 overflow-auto whitespace-pre-wrap break-words bg-surface-deeper rounded p-2 ${LOG_MONO}`}>{entry.output}</pre>}
        {entry.outputTruncated === true ? <p className={`${LOG_META} text-muted`}>Shortened: the output is cut at {entry.output?.length} characters.</p> : null}
        {entry.stderr === undefined ? null : <pre className={`max-h-60 overflow-auto whitespace-pre-wrap break-words bg-surface-deeper rounded p-2 text-hue-red ${LOG_MONO}`}>{entry.stderr}</pre>}
        {entry.output === undefined && entry.stderr === undefined ? <p className={`${LOG_META} text-muted`}>This hook printed nothing.</p> : null}
      </div>
    ),
  };
}
