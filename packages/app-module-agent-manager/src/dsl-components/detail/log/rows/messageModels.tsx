import { CodeBlock, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';
import type { LogEntry, ReplyMessageDto } from '#dsl-components/detail/deps.js';
import { peerText } from '../send/reconcile.js';
import { firstLine, formatDuration } from '../frame/format.js';
import { MessageImages } from '../body/MessageImages.js';
import { ShortenedText } from '../body/ShortenedText.js';
import { exceeds, type RowModel } from './rowModelTypes.js';

function priorityOf(value: string | undefined): 'next' | 'now' | undefined {
  return value === 'now' || value === 'next' ? value : undefined;
}

/** A reply sent from agent-manager, as the transcript has it: the person's bubble, with the words they wrote (the wrapper Claude Code adds around a peer message is not shown). */
function webReplyModel(entry: Extract<LogEntry, { kind: 'user-prompt' }>, delivery: ReplyMessageDto | undefined): RowModel {
  const webReply = entry.webReply;
  const priority = priorityOf(delivery?.priority);
  return {
    key: entry.key,
    role: 'user',
    icon: 'user',
    label: 'You',
    summary: firstLine(webReply?.text ?? entry.text),
    tone: 'normal',
    expandable: false,
    ...(priority === 'now' ? { cue: 'interrupt' as const } : {}),
    ...(entry.timestamp === undefined ? {} : { timestamp: entry.timestamp }),
    // The transcript shows it, so the agent has it, whatever an earlier verdict of the audit said.
    send: { state: 'seen', reason: 'The transcript shows the message', hint: '', ...(priority === undefined ? {} : { priority }) },
    body: () => (
      <VerticalStack gap="gap-1">
        <Text text={webReply?.text ?? entry.text} size="sm" wrap="anywhere" />
      </VerticalStack>
    ),
  };
}

export function promptModel(entry: Extract<LogEntry, { kind: 'user-prompt' }>, delivery?: ReplyMessageDto): RowModel {
  if (entry.webReply !== undefined) {
    return webReplyModel(entry, delivery);
  }
  const base = { key: entry.key, tone: 'normal' as const, ...(entry.timestamp === undefined ? {} : { timestamp: entry.timestamp }) };
  const images = entry.images.length > 0 ? <MessageImages entry={entry} /> : null;
  const body = (): ReactNode => (
    <VerticalStack gap="gap-1">
      <ShortenedText entry={entry} render={(text) => <Text text={entry.source === 'peer' ? peerText(text) : text} size="sm" wrap="anywhere" />} />
      {images}
    </VerticalStack>
  );
  // Text Claude Code wrote itself (a slash command, its output, a caveat): a quiet notice with a readable label, collapsed, the inner text one click away.
  // The text was kept whole by the server (ANSI escapes removed), so nothing is lost; an unknown tag never gets here (the server only flags known ones).
  if (entry.harness !== undefined) {
    const { harness } = entry;
    const detail = harness.detail !== '' && harness.detail !== harness.summary ? harness.detail : '';
    return {
      ...base,
      tone: harness.level === 'error' ? 'error' : 'muted',
      role: 'meta',
      icon: harness.label.startsWith('Command') || harness.label.startsWith('Shell') ? 'square-terminal' : 'server-cog',
      label: harness.label,
      summary: harness.summary,
      expandable: detail !== '',
      body: detail === '' ? null : () => <CodeBlock text={detail} />,
    };
  }
  if (entry.source === 'human' || entry.source === 'other') {
    return { ...base, role: 'user', icon: 'user', label: entry.queued ? 'You (queued)' : 'You', summary: firstLine(entry.text), expandable: false, body };
  }
  const feedback = /^\s*Stop hook feedback:\s*/.exec(entry.text);
  if (feedback !== null && entry.source !== 'peer') {
    // What a blocking Stop hook said to the agent: named for what it is, its own text is the summary.
    const said = entry.text.slice(feedback[0].length);
    return { ...base, tone: 'muted', role: 'meta', icon: 'plug', label: 'Stop hook feedback', summary: firstLine(said), expandable: exceeds(said, firstLine(said)), body: exceeds(said, firstLine(said)) ? () => <Text text={said} size="sm" wrap="anywhere" /> : null };
  }
  const label = entry.source === 'peer' ? `Message from ${entry.peer?.name ?? entry.peer?.from ?? 'another session'}` : entry.source === 'task-notification' ? 'Background task finished' : 'Added by the harness';
  const icon = entry.source === 'peer' ? 'user-cog' : entry.source === 'task-notification' ? 'info' : 'server-cog';
  // A message of another session is its own words: the wrapper Claude Code adds around it is not shown.
  const shown = entry.source === 'peer' ? peerText(entry.text) : entry.text;
  const summary = firstLine(shown);
  // The text opens only when it says more than the summary line (more lines, a cut line, images, a shortened text).
  const more = exceeds(shown, summary) || entry.images.length > 0 || entry.textTruncated;
  return { ...base, tone: 'muted', role: 'meta', icon, label, summary, expandable: more, body: more ? body : null };
}

export function noticeModel(entry: Extract<LogEntry, { kind: 'system-notice' }>): RowModel {
  const parts = [entry.text, entry.durationMs === undefined ? undefined : `took ${formatDuration(entry.durationMs)}`, entry.hookErrorCount ? `${entry.hookErrorCount} hook error(s)` : undefined].filter((part): part is string => part !== undefined && part !== '');
  const text = parts.join(' - ');
  return {
    key: entry.key,
    role: 'meta',
    icon: entry.level === 'error' ? 'triangle-alert' : 'square-terminal',
    label: `System: ${entry.noticeKind === 'other' ? entry.subtype : entry.noticeKind}`,
    summary: firstLine(text),
    tone: entry.level === 'error' ? 'error' : 'muted',
    // A turn duration has a body that only repeats its summary, a stop-hook without text has none: neither opens.
    expandable: text.length > 0 && exceeds(text, firstLine(text)),
    body: text === '' || !exceeds(text, firstLine(text)) ? null : () => <Text text={text} size="sm" wrap="anywhere" />,
    ...(entry.timestamp === undefined ? {} : { timestamp: entry.timestamp }),
  };
}

/**
 * The summary Claude Code writes after a compaction (a user-role line the person did not write): a quiet system-style row, collapsed, the first line as preview,
 * the whole text one click away. Never the "You" bubble, no thread, not one of "my messages".
 */
export function compactSummaryModel(entry: Extract<LogEntry, { kind: 'compact-summary' }>): RowModel {
  const summary = firstLine(entry.text);
  const more = exceeds(entry.text, summary) || entry.textTruncated;
  return {
    key: entry.key,
    role: 'meta',
    icon: 'server-cog',
    label: 'Compaction summary',
    summary,
    tone: 'muted',
    expandable: more,
    body: more ? () => <ShortenedText entry={entry} render={(text) => <Text text={text} size="sm" wrap="anywhere" />} /> : null,
    ...(entry.timestamp === undefined ? {} : { timestamp: entry.timestamp }),
  };
}
