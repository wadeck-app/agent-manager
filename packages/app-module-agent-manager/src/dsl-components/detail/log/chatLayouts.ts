import type { ChatLayoutVariant } from '../deps.js';
import { CHAT_LAYOUT_CLASSES } from '../../../commons/chatLayoutClasses.js';

/**
 * How the messages of the conversation (yours and the agent ones) are drawn: ONE descriptor per layout, read by ChatMessage (one renderer for the content and
 * the actions of every layout). A layout is only classes and a few modes. The user picks it in the list menu (Chat section) or in the log filter popup, saved in
 * this browser (logic/chatLayoutPref.ts). Tool calls, thinking, hooks and notices are not messages: they keep their rows and only follow the `column` and `gap`
 * of the layout.
 */

/** Where the sender is told: a text glyph before the message, or nowhere (the name is then in the header, or only read aloud). */
export type LeadMode = 'none' | 'prefix';
/** The line above the text: inline (name, age, marks, actions) or none. */
export type HeaderMode = 'inline' | 'none';
/** The age: in the header, or in the toolbar shown on hover or focus. */
export type TimeMode = 'header' | 'hover';

export interface MessageStyle {
  /** The row: the alignment of the message in the column. */
  outer: string;
  /** The message itself: bubble, rule or plain. */
  card: string;
  /** The colour of the message (background, rule); the interrupt cue replaces it. */
  tone: string;
  lead: LeadMode;
  /** Classes of the lead cell (the prefix colour). */
  leadClass: string;
  /** The text glyph of the prefix lead. */
  prefix: string;
  header: HeaderMode;
  /** The name in the header. */
  name: string;
  time: TimeMode;
  /** Lines shown before Show more; absent: the whole message. */
  clampLines?: number;
}

export interface ChatLayout {
  /** The column of every row (messages and the other rows): width and alignment. */
  column: string;
  /** The space between rows. */
  gap: string;
  /** What shows a message that interrupted the running step. */
  interrupt: string;
  user: MessageStyle;
  assistant: MessageStyle;
}

// The black circle (U+25CF), written as a code point: the sources are ASCII only.
const BULLET = String.fromCodePoint(0x25cf);

// Template for messages without custom name styling
const NONE = { lead: 'none', leadClass: '', prefix: '', header: 'none', name: CHAT_LAYOUT_CLASSES.headerName, time: 'hover' } as const satisfies Partial<MessageStyle>;

const BUBBLES: ChatLayout = {
  column: CHAT_LAYOUT_CLASSES.bubbles.column,
  gap: CHAT_LAYOUT_CLASSES.bubbles.gap,
  interrupt: CHAT_LAYOUT_CLASSES.bubbles.interrupt,
  user: { ...NONE, header: 'inline', time: 'header', outer: CHAT_LAYOUT_CLASSES.bubbles.user.outer, card: CHAT_LAYOUT_CLASSES.bubbles.user.card, tone: CHAT_LAYOUT_CLASSES.bubbles.user.tone },
  assistant: { ...NONE, header: 'inline', time: 'header', outer: CHAT_LAYOUT_CLASSES.bubbles.assistant.outer, card: CHAT_LAYOUT_CLASSES.bubbles.assistant.card, tone: CHAT_LAYOUT_CLASSES.bubbles.assistant.tone },
};

const CLAUDE_AI: ChatLayout = {
  column: CHAT_LAYOUT_CLASSES.claudeAi.column,
  gap: CHAT_LAYOUT_CLASSES.claudeAi.gap,
  interrupt: CHAT_LAYOUT_CLASSES.claudeAi.interrupt,
  user: { ...NONE, outer: CHAT_LAYOUT_CLASSES.claudeAi.user.outer, card: CHAT_LAYOUT_CLASSES.claudeAi.user.card, tone: CHAT_LAYOUT_CLASSES.claudeAi.user.tone },
  assistant: { ...NONE, outer: CHAT_LAYOUT_CLASSES.claudeAi.assistant.outer, card: CHAT_LAYOUT_CLASSES.claudeAi.assistant.card, tone: CHAT_LAYOUT_CLASSES.claudeAi.assistant.tone },
};

const TERMINAL: ChatLayout = {
  column: CHAT_LAYOUT_CLASSES.terminal.column,
  gap: CHAT_LAYOUT_CLASSES.terminal.gap,
  interrupt: CHAT_LAYOUT_CLASSES.terminal.interrupt,
  user: { ...NONE, lead: 'prefix', leadClass: CHAT_LAYOUT_CLASSES.terminal.user.leadClass, prefix: '>', outer: CHAT_LAYOUT_CLASSES.terminal.user.outer, card: CHAT_LAYOUT_CLASSES.terminal.user.card, tone: CHAT_LAYOUT_CLASSES.terminal.user.tone },
  assistant: { ...NONE, lead: 'prefix', leadClass: CHAT_LAYOUT_CLASSES.terminal.assistant.leadClass, prefix: BULLET, outer: CHAT_LAYOUT_CLASSES.terminal.assistant.outer, card: CHAT_LAYOUT_CLASSES.terminal.assistant.card, tone: CHAT_LAYOUT_CLASSES.terminal.assistant.tone },
};

const RULE: ChatLayout = {
  column: CHAT_LAYOUT_CLASSES.rule.column,
  gap: CHAT_LAYOUT_CLASSES.rule.gap,
  interrupt: CHAT_LAYOUT_CLASSES.rule.interrupt,
  user: { ...NONE, header: 'inline', time: 'header', name: CHAT_LAYOUT_CLASSES.rule.user.name, outer: CHAT_LAYOUT_CLASSES.rule.user.outer, card: CHAT_LAYOUT_CLASSES.rule.user.card, tone: CHAT_LAYOUT_CLASSES.rule.user.tone, clampLines: 6 },
  assistant: { ...NONE, header: 'inline', time: 'header', name: CHAT_LAYOUT_CLASSES.rule.assistant.name, outer: CHAT_LAYOUT_CLASSES.rule.assistant.outer, card: CHAT_LAYOUT_CLASSES.rule.assistant.card, tone: CHAT_LAYOUT_CLASSES.rule.assistant.tone },
};

export const CHAT_LAYOUTS: Record<ChatLayoutVariant, ChatLayout> = {
  rule: RULE,
  bubbles: BUBBLES,
  'claude-ai': CLAUDE_AI,
  terminal: TERMINAL,
};

/** The names of the two senders when nothing else is said (a label that differs, "You (queued)", "You, via web", is shown even where the layout has no name). */
export const PLAIN_LABEL = { user: 'You', assistant: 'Claude' } as const;
