import type { LogEntry } from '#dsl-components/shared.js';

/*
 * "My messages": the messages the person sent to ONE agent, read from the transcript entries the log already holds (what was really sent, from this page or from
 * the terminal). Pure: the viewer publishes what this computes (detail/myMessages/myMessagesStore.ts), the marks on the scrollbar of the log draw it.
 */

/** Most messages listed: the newest ones. The rest of the loaded log is counted, never listed. */
export const MY_MESSAGES_CAP = 30;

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
  /** When it was sent (epoch ms), absent when the transcript line had no timestamp. */
  at?: number;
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
  const items = newestFirst.map(({ entry, text }): MyMessage => ({ key: entry.key, text, ...(entry.timestamp === undefined ? {} : { at: entry.timestamp }) }));
  return { items, hiddenLoaded, olderUnloaded };
}

