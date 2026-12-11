import { Bell, Cpu, Terminal, TriangleAlert, User, Users, Webhook } from 'lucide-react';
import type { ReactNode } from 'react';
import type { LogEntry, ReplyMessageDto } from '../deps.js';
import { peerText } from './reconcile.js';
import { firstLine, formatDuration } from './format.js';
import { LOG_META } from './sizes.js';
import { ShortenedText } from './ShortenedText.js';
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
    icon: User,
    iconClass: 'text-primary',
    label: 'You',
    summary: firstLine(webReply?.text ?? entry.text),
    tone: 'normal',
    expandable: false,
    ...(priority === 'now' ? { cue: 'interrupt' as const } : {}),
    ...(entry.timestamp === undefined ? {} : { timestamp: entry.timestamp }),
    // The transcript shows it, so the agent has it, whatever an earlier verdict of the audit said.
    send: { state: 'seen', reason: 'The transcript shows the message', hint: '', ...(priority === undefined ? {} : { priority }) },
    body: () => (
      <div className="flex flex-col gap-1">
        <p className="whitespace-pre-wrap break-words text-sm leading-am-log">{webReply?.text ?? entry.text}</p>
      </div>
    ),
  };
}

export function promptModel(entry: Extract<LogEntry, { kind: 'user-prompt' }>, delivery?: ReplyMessageDto): RowModel {
  if (entry.webReply !== undefined) {
    return webReplyModel(entry, delivery);
  }
  const base = { key: entry.key, tone: 'normal' as const, ...(entry.timestamp === undefined ? {} : { timestamp: entry.timestamp }) };
  const images = entry.images.length > 0 ? <p className={`${LOG_META} text-muted`}>{entry.images.length} image(s) attached, not shown.</p> : null;
  const body = (): ReactNode => (
    <div className="flex flex-col gap-1">
      <ShortenedText entry={entry} render={(text) => <p className="whitespace-pre-wrap break-words text-sm leading-am-log">{entry.source === 'peer' ? peerText(text) : text}</p>} />
      {images}
    </div>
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
      icon: harness.label.startsWith('Command') || harness.label.startsWith('Shell') ? Terminal : Cpu,
      iconClass: harness.level === 'error' ? 'text-hue-red' : 'text-muted',
      label: harness.label,
      summary: harness.summary,
      expandable: detail !== '',
      body: detail === '' ? null : () => <p className="whitespace-pre-wrap break-words text-sm leading-am-log">{detail}</p>,
    };
  }
  if (entry.source === 'human' || entry.source === 'other') {
    return { ...base, role: 'user', icon: User, iconClass: 'text-primary', label: entry.queued ? 'You (queued)' : 'You', summary: firstLine(entry.text), expandable: false, body };
  }
  const feedback = /^\s*Stop hook feedback:\s*/.exec(entry.text);
  if (feedback !== null && entry.source !== 'peer') {
    // What a blocking Stop hook said to the agent: named for what it is, its own text is the summary.
    const said = entry.text.slice(feedback[0].length);
    return { ...base, tone: 'muted', role: 'meta', icon: Webhook, iconClass: 'text-muted', label: 'Stop hook feedback', summary: firstLine(said), expandable: exceeds(said, firstLine(said)), body: exceeds(said, firstLine(said)) ? () => <p className="whitespace-pre-wrap break-words text-sm leading-am-log">{said}</p> : null };
  }
  const label = entry.source === 'peer' ? `Message from ${entry.peer?.name ?? entry.peer?.from ?? 'another session'}` : entry.source === 'task-notification' ? 'Background task finished' : 'Added by the harness';
  const icon = entry.source === 'peer' ? Users : entry.source === 'task-notification' ? Bell : Cpu;
  // A message of another session is its own words: the wrapper Claude Code adds around it is not shown.
  const shown = entry.source === 'peer' ? peerText(entry.text) : entry.text;
  const summary = firstLine(shown);
  // The text opens only when it says more than the summary line (more lines, a cut line, images, a shortened text).
  const more = exceeds(shown, summary) || entry.images.length > 0 || entry.textTruncated;
  return { ...base, tone: 'muted', role: 'meta', icon, iconClass: 'text-muted', label, summary, expandable: more, body: more ? body : null };
}

export function noticeModel(entry: Extract<LogEntry, { kind: 'system-notice' }>): RowModel {
  const parts = [entry.text, entry.durationMs === undefined ? undefined : `took ${formatDuration(entry.durationMs)}`, entry.hookErrorCount ? `${entry.hookErrorCount} hook error(s)` : undefined].filter((part): part is string => part !== undefined && part !== '');
  const text = parts.join(' - ');
  return {
    key: entry.key,
    role: 'meta',
    icon: entry.level === 'error' ? TriangleAlert : Terminal,
    iconClass: entry.level === 'error' ? 'text-hue-red' : 'text-muted',
    label: `System: ${entry.noticeKind === 'other' ? entry.subtype : entry.noticeKind}`,
    summary: firstLine(text),
    tone: entry.level === 'error' ? 'error' : 'muted',
    // A turn duration has a body that only repeats its summary, a stop-hook without text has none: neither opens.
    expandable: text.length > 0 && exceeds(text, firstLine(text)),
    body: text === '' || !exceeds(text, firstLine(text)) ? null : () => <p className="whitespace-pre-wrap break-words text-sm leading-am-log">{text}</p>,
    ...(entry.timestamp === undefined ? {} : { timestamp: entry.timestamp }),
  };
}
