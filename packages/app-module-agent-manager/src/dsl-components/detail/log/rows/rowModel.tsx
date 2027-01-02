import { Markdown, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { threadAnchorOf } from '#dsl-components/detail/deps.js';
import { peerText } from '../send/reconcile.js';
import { firstLine, formatBytes, formatDuration } from '../frame/format.js';
import type { Row } from './grouping.js';
import { hookModel } from './hookModel.js';
import { compactSummaryModel, noticeModel, promptModel } from './messageModels.js';
import { exceeds, type DeliveryLookup, type RowModel } from './rowModelTypes.js';
import { ShortenedText } from '../body/ShortenedText.js';
import { describeCompaction } from './compactionModel.js';
import { describeSystem } from './systemModel.js';
import { callModel, describeGroup } from '../tools/toolModels.js';

export type { DeliveryLookup, OpenContext, RowModel } from './rowModelTypes.js';
export { describeGroup } from '../tools/toolModels.js';
export { describePending } from '../send/pendingModel.js';

export function describeEntry(entry: LogEntry, deliveryOf?: DeliveryLookup): RowModel {
  const model = describeEntryBase(entry, deliveryOf);
  const anchor = threadAnchorOf(entry);
  return anchor === undefined ? model : { ...model, anchor };
}

function describeEntryBase(entry: LogEntry, deliveryOf?: DeliveryLookup): RowModel {
  const at = entry.timestamp === undefined ? {} : { timestamp: entry.timestamp };
  switch (entry.kind) {
    case 'user-prompt':
      return promptModel(entry, entry.webReply === undefined ? undefined : deliveryOf?.(entry.webReply.messageId));
    case 'compact-summary':
      return compactSummaryModel(entry);
    case 'assistant-text':
      return {
        key: entry.key,
        role: 'assistant',
        icon: 'bot',
        label: 'Claude',
        summary: firstLine(entry.text),
        tone: 'normal',
        expandable: false,
        ...at,
        body: () => (
          <VerticalStack gap="gap-1">
            <ShortenedText entry={entry} render={(text) => <Markdown text={text} breaks />} />
          </VerticalStack>
        ),
      };
    case 'thinking': {
      const fold = entry.fold;
      const ms = fold === undefined ? entry.durationMs : fold.totalMs;
      return {
        key: entry.key,
        role: 'meta',
        icon: 'info',
        label: 'Thinking',
        // No text: nothing to open; a folded run says how many blocks it stands for.
        summary: fold !== undefined ? (fold.count > 1 ? `x${fold.count}` : '') : firstLine(entry.text),
        tone: 'muted',
        expandable: entry.text !== '' && (exceeds(entry.text, firstLine(entry.text)) || entry.textTruncated),
        ...at,
        ...(ms === undefined || ms === 0 ? {} : { trailing: <Text text={formatDuration(ms)} tone="muted" size="xs" /> }),
        body: () => (
          <VerticalStack gap="gap-1">
            <ShortenedText entry={entry} render={(text) => <Text text={text} italic tone="muted" size="sm" wrap="preserve" />} />
          </VerticalStack>
        ),
      };
    }
    case 'tool-call':
      return callModel(entry);
    case 'system-notice':
      return noticeModel(entry);
    case 'hook':
      return hookModel(entry);
    case 'queue-operation': {
      // The person's message (or another session's) typed while the agent was busy: the row says whose it is and what became of it. Other lines stay raw.
      if (entry.queueState !== undefined) {
        const mine = entry.contentKind === 'text';
        const result = entry.queueState === 'waiting' ? 'waiting' : entry.queueState === 'absorbed' ? 'read mid-turn' : 'started';
        return {
          key: entry.key,
          role: 'meta',
          icon: entry.queueState === 'waiting' ? 'clock' : 'list',
          label: mine ? 'You, queued' : 'Another session, queued',
          summary: firstLine(peerText(entry.contentPreview ?? ''), 160),
          tone: entry.queueState === 'waiting' ? 'normal' : 'muted',
          expandable: false,
          body: null,
          trailing: <Text text={result} tone="muted" size="xs" />,
          ...at,
        };
      }
      const what = [entry.operation, entry.reason, entry.contentKind === undefined ? undefined : `(${entry.contentKind})`].filter(Boolean).join(' ');
      return { key: entry.key, role: 'meta', icon: 'list', label: 'Queue', summary: `${what}${entry.contentPreview ? `: ${firstLine(entry.contentPreview, 100)}` : ''}`, tone: 'muted', expandable: false, body: null, ...at };
    }
    case 'fork-ref':
      return { key: entry.key, role: 'meta', icon: 'git-fork', label: 'Forked', summary: `from session ${entry.parentSessionId ?? 'unknown'}`, tone: 'muted', expandable: false, body: null, ...at };
    case 'usage':
      return { key: entry.key, role: 'meta', icon: 'server-cog', label: 'Token usage', summary: `${entry.contextEstimate} tokens of context`, tone: 'muted', expandable: false, body: null, ...at };
    case 'model-change':
      // "Model changed: Sonnet 4.6 -> Haiku 5.5" (the text is made by the core); the scope of a /model command is said in the same line, not hidden in a fold.
      return {
        key: entry.key,
        role: 'meta',
        icon: 'arrow-right',
        label: 'Model changed',
        summary: `${entry.text}${entry.scope === 'session' ? ' (for this session)' : entry.scope === 'default' ? ' (saved as the default)' : ''}`,
        tone: 'normal',
        expandable: false,
        body: null,
        ...at,
      };
    case 'model-info':
      // A quiet row, visible (never hidden): which model the session started on or was switched to, as the transcript announces it.
      return { key: entry.key, role: 'meta', icon: 'server-cog', label: 'Model', summary: entry.displayName, tone: 'muted', expandable: false, body: null, ...at };
    case 'unknown':
    case 'unparsable':
    case 'oversize': {
      const detail =
        entry.kind === 'unknown'
          ? `type "${entry.lineType}", fields: ${entry.keys.join(', ')}`
          : entry.kind === 'unparsable'
            ? `not JSON (${entry.reason})`
            : `line of ${formatBytes(entry.bytes)} over the ${formatBytes(entry.limit)} limit${entry.lineType === undefined ? '' : `, type "${entry.lineType}"`}`;
      return { key: entry.key, role: 'meta', icon: 'circle-help', label: 'Unrecognised entry', summary: `${entry.kind}: ${detail}`, tone: 'muted', expandable: false, body: null, ...at };
    }
    default:
      // An entry kind a newer server sends and this page does not know: shown with its kind name, never dropped (the compiler flags a kind added without a case above).
      return unknownKindModel(entry);
  }
}

function unknownKindModel(entry: never): RowModel {
  const kind = String(Reflect.get(entry, 'kind'));
  const key = String(Reflect.get(entry, 'key'));
  return { key, role: 'meta', icon: 'circle-help', label: 'Unrecognised entry', summary: `kind "${kind}": this page does not know how to show it`, tone: 'muted', expandable: false, body: null };
}

export function describeRow(row: Row, deliveryOf?: DeliveryLookup): RowModel {
  if (row.type === 'compaction') {
    return describeCompaction(row, (entry) => describeEntry(entry, deliveryOf));
  }
  if (row.type === 'system') {
    return describeSystem(row, (entry) => describeEntry(entry, deliveryOf));
  }
  return row.type === 'group' ? describeGroup(row) : describeEntry(row.entry, deliveryOf);
}
