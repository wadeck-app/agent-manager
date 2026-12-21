import type { LogEntry } from '../shared.js';

/*
 * "My messages": the messages the person sent to ONE agent, read from the transcript entries the log already holds (what was really sent, from this page or from
 * the terminal). Pure: the viewer publishes what this computes (detail/myMessages/myMessagesStore.ts), the variants of the A/B test `my-messages` draw it.
 */

/** Most messages listed: the newest ones. The rest of the loaded log is counted, never listed. */
export const MY_MESSAGES_CAP = 30;

/** Characters of the one-line preview kept for a search and a list row. */
export const ONE_LINE_CHARS = 140;

/**
 * The words the person wrote, when this entry is a prompt of theirs; undefined for everything else. Counted: a prompt typed (source human), an older line
 * nothing identifies (source other) and the wrapper of a message sent from this page (its `webReply.text`). Not counted: what Claude Code injected (slash
 * commands and their output, reminders: `harness`), a message from another session (peer), a task notification, an injected or meta prompt, the first line
 * of a sub-agent transcript (`ownerAgentId`), a blank text. The tool results are not user prompts at all in the entry model.
 */
export function isHumanPrompt(entry: LogEntry): string | undefined {
  if (entry.kind !== 'user-prompt' || entry.ownerAgentId !== undefined || entry.harness !== undefined || entry.isMeta) {
    return undefined;
  }
  if (entry.webReply === undefined && entry.source !== 'human' && entry.source !== 'other') {
    return undefined;
  }
  const text = entry.webReply?.text ?? entry.text;
  return text.trim() === '' ? undefined : text;
}

/** One line: breaks and runs of spaces collapsed, cut with "..." so the result is never longer than `max`. */
export function oneLine(text: string, max: number): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length <= max ? line : `${line.slice(0, Math.max(0, max - 3))}...`;
}

export interface MyMessage {
  /** The key of the entry: the `data-row-key` of its row in the log. */
  key: string;
  /** The text as written (may hold line breaks). */
  text: string;
  /** The one-line preview. */
  line: string;
  /** When it was sent (epoch ms), absent when the transcript line had no timestamp. */
  at?: number;
  /** 1 for the oldest message of the list, N for the newest: the number the rail shows. */
  number: number;
}

export interface MyMessages {
  /** Newest first, at most MY_MESSAGES_CAP. */
  items: MyMessage[];
  /** Messages of the LOADED log that are older than the list: counted, not listed. */
  hiddenLoaded: number;
  /** The transcript has older entries that are not loaded yet (they may hold more messages). */
  olderUnloaded: boolean;
}

/**
 * The newest messages of the loaded entries (the log holds a page of 100 and grows by pages on demand, never the whole transcript). One pass from the end;
 * only the first MY_MESSAGES_CAP get a preview, the older ones are just counted. The viewer runs it once per change of its entries, not per render.
 */
export function collectMyMessages(entries: readonly LogEntry[], olderUnloaded: boolean): MyMessages {
  const newestFirst: { entry: LogEntry; text: string }[] = [];
  let hiddenLoaded = 0;
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index]!;
    const text = isHumanPrompt(entry);
    if (text === undefined) {
      continue;
    }
    if (newestFirst.length < MY_MESSAGES_CAP) {
      newestFirst.push({ entry, text });
    } else {
      hiddenLoaded += 1;
    }
  }
  const count = newestFirst.length;
  const items = newestFirst.map(({ entry, text }, index): MyMessage => ({ key: entry.key, text, line: oneLine(text, ONE_LINE_CHARS), ...(entry.timestamp === undefined ? {} : { at: entry.timestamp }), number: count - index }));
  return { items, hiddenLoaded, olderUnloaded };
}

/** The field after the user chose what to do with their draft. A blank draft is simply replaced. */
export function fillText(draft: string, message: string, mode: 'replace' | 'append'): string {
  return mode === 'append' && draft.trim() !== '' ? `${draft}\n\n${message}` : message;
}

export interface RecallInput {
  /** The text of the field now. */
  text: string;
  /** The index (0 = newest) of the message the field shows, undefined when the cycle has not started. */
  index: number | undefined;
  /** The messages, newest first. */
  messages: readonly string[];
  key: 'ArrowUp' | 'ArrowDown';
}

export interface RecallResult {
  text: string;
  index: number | undefined;
  /** ArrowUp on the oldest message: nothing older, said by the hint. */
  atEnd?: true;
}

/**
 * ArrowUp / ArrowDown in the field, like the history of a shell. It acts only on an empty field or on a field that still holds, unedited, the message it
 * recalled: any other text is the user's draft and is left alone (undefined: the key keeps its normal meaning, the cursor moves).
 */
export function recallStep({ text, index, messages, key }: RecallInput): RecallResult | undefined {
  const pristine = index !== undefined && text === messages[index];
  if (messages.length === 0 || !(text === '' || pristine)) {
    return undefined;
  }
  if (key === 'ArrowUp') {
    if (index === undefined) {
      return { text: messages[0]!, index: 0 };
    }
    return index + 1 >= messages.length ? { text, index, atEnd: true } : { text: messages[index + 1]!, index: index + 1 };
  }
  if (index === undefined) {
    return undefined;
  }
  return index === 0 ? { text: '', index: undefined } : { text: messages[index - 1]!, index: index - 1 };
}
