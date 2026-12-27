import { classifyHarnessText } from '../entries/harness.js';
import { oneLine, stripAnsi } from '../entries/text.js';

/** Bytes read from the start of a transcript for the summary of an older session. */
export const OLDER_HEAD_BYTES = 64 * 1024;
/** Bytes read from the end of a transcript for the summary of an older session. */
export const OLDER_TAIL_BYTES = 256 * 1024;
/** Longest first message (characters). */
export const OLDER_MESSAGE_CHARS = 140;
/** A line longer than this is not parsed (a tool result or an image, never a title or a prompt). */
const MAX_PARSED_LINE = 256 * 1024;

export interface OlderSummaryInput {
  /** The first bytes of the file (decoded as UTF-8). */
  head: string;
  /** The last bytes of the file; empty when the head already holds the whole file. */
  tail: string;
  /** The head is the whole file: its last line is complete. Otherwise the last line is cut and dropped. */
  headIsWholeFile: boolean;
  /** The tail starts at the start of the file: its first line is complete. Otherwise the first line is cut and dropped. */
  tailStartsFile: boolean;
}

/** What the list of older sessions shows. Never assistant text, a tool call or a path of a file: only these four facts. */
export interface OlderSummary {
  /** The first `cwd` of the head; empty when none. */
  cwd: string;
  /** custom-title, else ai-title, else agent-name (last one seen); empty when none. */
  title: string;
  /** The first message the person wrote, one line; empty when the head holds none (not proof that there is none). */
  firstMessage: string;
  /** Model of the last assistant entry that names one; empty when none. */
  model: string;
}

type Json = Record<string, unknown>;

function linesOf(text: string, dropFirst: boolean, dropLast: boolean): string[] {
  const lines = text.split('\n');
  if (dropLast) {
    lines.pop();
  }
  if (dropFirst) {
    lines.shift();
  }
  return lines.filter((line) => line.trim() !== '');
}

function parse(line: string): Json | undefined {
  if (line.length > MAX_PARSED_LINE) {
    return undefined;
  }
  try {
    const value: unknown = JSON.parse(line);
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : undefined;
  } catch {
    // A line cut by the window or being written: it carries no fact, the next ones do.
    return undefined;
  }
}

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** The text of a user entry the person wrote: a string, or the text blocks of an array (a tool result or an image is not text). */
function userText(entry: Json): string {
  const message = entry['message'];
  const content = typeof message === 'object' && message !== null ? (message as Json)['content'] : undefined;
  if (typeof content === 'string') {
    return content;
  }
  if (!Array.isArray(content)) {
    return '';
  }
  const blocks = content as unknown[];
  if (blocks.some((block) => typeof block === 'object' && block !== null && (block as Json)['type'] === 'tool_result')) {
    return '';
  }
  return blocks
    .map((block) => (typeof block === 'object' && block !== null && (block as Json)['type'] === 'text' ? str((block as Json)['text']) : ''))
    .filter((text) => text !== '')
    .join('\n');
}

function realPrompt(entry: Json): string {
  if (entry['type'] !== 'user' || entry['isMeta'] === true || entry['isSidechain'] === true || entry['isCompactSummary'] === true) {
    return '';
  }
  const text = stripAnsi(userText(entry)).trim();
  if (text === '' || classifyHarnessText(text) !== undefined) {
    return '';
  }
  return oneLine(text, OLDER_MESSAGE_CHARS);
}

/**
 * The few facts the list of older sessions shows, read from the head and the tail of a transcript (two bounded windows, never the whole file): the first
 * `cwd`, the title (last custom-title, else last ai-title, else last agent-name: precedence is a decision, research/older-sessions.md measured no file
 * with two kinds disagreeing), the first message the person wrote (harness text skipped) and the last model. Pure: no file access; a line cut by a window
 * is dropped. A fact that is not in the windows is an empty string, never a guess.
 */
export function summarizeOlder(input: OlderSummaryInput): OlderSummary {
  const head = linesOf(input.head, false, !input.headIsWholeFile);
  const tail = linesOf(input.tail, !input.tailStartsFile, false);
  let cwd = '';
  let firstMessage = '';
  let model = '';
  const titles: Record<string, string> = {};
  for (const [index, line] of [...head, ...tail].entries()) {
    const inHead = index < head.length;
    const isTitle = line.includes('-title"') || line.includes('"agent-name"');
    const wantsCwd = cwd === '' && inHead;
    const wantsPrompt = firstMessage === '' && inHead && line.includes('"user"');
    const wantsModel = line.includes('"model"');
    if (!isTitle && !wantsCwd && !wantsPrompt && !wantsModel) {
      continue;
    }
    const entry = parse(line);
    if (entry === undefined) {
      continue;
    }
    const type = entry['type'];
    if (wantsCwd && str(entry['cwd']) !== '') {
      cwd = str(entry['cwd']);
    }
    if (type === 'custom-title') {
      titles['custom'] = str(entry['customTitle']) || (titles['custom'] ?? '');
    } else if (type === 'ai-title') {
      titles['ai'] = str(entry['aiTitle']) || (titles['ai'] ?? '');
    } else if (type === 'agent-name') {
      titles['agent'] = str(entry['agentName']) || (titles['agent'] ?? '');
    } else if (wantsPrompt) {
      firstMessage = realPrompt(entry);
    } else if (type === 'assistant') {
      const message = entry['message'];
      const named = typeof message === 'object' && message !== null ? str((message as Json)['model']) : '';
      if (named !== '' && named !== '<synthetic>') {
        model = named;
      }
    }
  }
  return { cwd, title: titles['custom'] || titles['ai'] || titles['agent'] || '', firstMessage, model };
}
