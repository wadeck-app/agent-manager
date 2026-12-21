import type { ChatLayoutVariant } from '../deps.js';
import type { ChatDesignVariant } from '@/dsl-components/logic/chatDesignAb.js';
import { chatClassesOf, type ChatLayoutId } from '@/commons/chatLayoutClasses.js';

/**
 * How the messages of the conversation (yours and the agent ones) are drawn: ONE descriptor per layout, read by ChatMessage (one renderer for the content and
 * the actions of every layout). A layout is a few modes (the classes are in the forks, commons/chatLayoutClasses.ts). The user picks it in the list menu (Chat section) or in the log
 * filter popup, saved in this browser (logic/chatLayoutPref.ts). Tool calls, thinking, hooks and notices are not messages: they keep their rows and only follow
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

export const CHAT_LAYOUTS: Record<ChatLayoutVariant, ChatLayout> = {
  rule: RULE,
  bubbles: BUBBLES,
  'claude-ai': CLAUDE_AI,
  terminal: TERMINAL,
};

// The designs of the A/B test chat-message-design (logic/chatDesignAb.ts). The rows are as tall as the layout says; what changes is the place, the width, the shape and the sender mark.
const DESIGN_GAP = (id: ChatDesignVariant) => chatClassesOf(id).gap;

export const CHAT_DESIGNS: Record<ChatDesignVariant, ChatLayout> = {
  split: { id: 'split', gap: DESIGN_GAP('split'), user: HEADED, assistant: HEADED },
  mirror: { id: 'mirror', gap: DESIGN_GAP('mirror'), user: HEADED, assistant: HEADED },
  band: { id: 'band', gap: DESIGN_GAP('band'), user: { ...HEADED, clampLines: 6 }, assistant: HEADED },
  pill: { id: 'pill', gap: DESIGN_GAP('pill'), user: NONE, assistant: HEADED },
  lanes: { id: 'lanes', gap: DESIGN_GAP('lanes'), user: NONE, assistant: HEADED },
  glyph: {
    id: 'glyph',
    gap: DESIGN_GAP('glyph'),
    user: { ...NONE, lead: 'prefix', prefix: '>' },
    assistant: { ...NONE, lead: 'prefix', prefix: BULLET },
  },
};

/** The descriptor of the layout in use: a design under test, else the saved layout. */
export function chatLayoutOf(id: ChatLayoutId): ChatLayout {
  return id in CHAT_DESIGNS ? CHAT_DESIGNS[id as ChatDesignVariant] : CHAT_LAYOUTS[id as ChatLayoutVariant];
}

/** The names of the two senders when nothing else is said (a label that differs, "You (queued)", "You, via web", is shown even where the layout has no name). */
export const PLAIN_LABEL = { user: 'You', assistant: 'Claude' } as const;
