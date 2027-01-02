import type { ChatLayoutVariant } from '#dsl-components/detail/deps.js';
import { chatClassesOf, type ChatLayoutId } from '#commons/chatLayoutClasses.js';

/**
 * How the messages of the conversation (yours and the agent ones) are drawn: ONE descriptor per layout, read by ChatMessage (one renderer for the content and
 * the actions of every layout). A layout is a few modes (the classes are in the forks, commons/chatLayoutClasses.ts). The user picks it in the list menu (Chat section) or in the log
 * filter popup, saved in this browser (logic/log/chatLayoutPref.ts). Tool calls, thinking, hooks and notices are not messages: they keep their rows and only follow
 * the `gap` of the layout.
 */

/** Where the sender is told: a text glyph before the message, or nowhere (the name is then in the header, or only read aloud). */
export type LeadMode = 'none' | 'prefix';
/** The line above the text: inline (name, age, marks, actions) or none. */
export type HeaderMode = 'inline' | 'none';
/** The age: in the header, or in the toolbar shown on hover or focus. */
export type TimeMode = 'header' | 'hover';

export interface MessageStyle {
  lead: LeadMode;
  /** The text glyph of the prefix lead. */
  prefix: string;
  header: HeaderMode;
  time: TimeMode;
  /** Lines shown before Show more; absent: the whole message. */
  clampLines?: number;
}

export interface ChatLayout {
  /** The id of the layout: the forks map it to the classes (commons/chatLayoutClasses.ts). */
  id: ChatLayoutId;
  /** The space between rows (a gap token of the stack). */
  gap: string;
  user: MessageStyle;
  assistant: MessageStyle;
}

// The black circle (U+25CF), written as a code point: the sources are ASCII only.
const BULLET = String.fromCodePoint(0x25cf);

// Template for a message without a header or a lead
const NONE = { lead: 'none', prefix: '', header: 'none', time: 'hover' } as const satisfies MessageStyle;
const HEADED = { ...NONE, header: 'inline', time: 'header' } as const satisfies MessageStyle;

const BUBBLES: ChatLayout = { id: 'bubbles', gap: chatClassesOf('bubbles').gap, user: HEADED, assistant: HEADED };

const CLAUDE_AI: ChatLayout = { id: 'claude-ai', gap: chatClassesOf('claude-ai').gap, user: NONE, assistant: NONE };

const TERMINAL: ChatLayout = {
  id: 'terminal',
  gap: chatClassesOf('terminal').gap,
  user: { ...NONE, lead: 'prefix', prefix: '>' },
  assistant: { ...NONE, lead: 'prefix', prefix: BULLET },
};

const RULE: ChatLayout = { id: 'rule', gap: chatClassesOf('rule').gap, user: { ...HEADED, clampLines: 6 }, assistant: HEADED };

// Mirror: yours narrow with a thick rule on its right edge, the agent's wide with a thick purple rule on its left edge (the sides differ by place and width).
const MIRROR: ChatLayout = { id: 'mirror', gap: chatClassesOf('mirror').gap, user: HEADED, assistant: HEADED };

export const CHAT_LAYOUTS: Record<ChatLayoutVariant, ChatLayout> = {
  mirror: MIRROR,
  rule: RULE,
  bubbles: BUBBLES,
  'claude-ai': CLAUDE_AI,
  terminal: TERMINAL,
};

/** The names of the two senders when nothing else is said (a label that differs, "You (queued)", "You, via web", is shown even where the layout has no name). */
export const PLAIN_LABEL = { user: 'You', assistant: 'Claude' } as const;
