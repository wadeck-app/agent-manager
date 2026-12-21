/*
 * The A/B test `chat-message-design` (todo 1swqwk3y): six designs that draw YOUR messages and the agent ones in clearly different places and shapes, tried
 * on the real page behind the dock. `pref` keeps the saved chat layout (logic/chatLayoutPref.ts); any other choice replaces it for the messages only (tool calls,
 * thinking and the other rows are untouched). The classes are in commons/chatLayoutClasses.ts, the descriptors in detail/log/chatLayouts.ts.
 */

/** The designs of the test (the same list as ChatDesignId of commons/chatLayoutClasses.ts, which commons cannot import from here). */
export const CHAT_DESIGN_IDS = ['split', 'mirror', 'band', 'pill', 'lanes', 'glyph'] as const;
export type ChatDesignVariant = (typeof CHAT_DESIGN_IDS)[number];

/** The choices of the dock: the saved layout first (the default, nothing changes), then the designs. */
export type ChatDesignChoice = 'pref' | ChatDesignVariant;

export const DEFAULT_CHAT_DESIGN: ChatDesignChoice = 'pref';

export const CHAT_DESIGN_AB_ID = 'chat-message-design';

export const CHAT_DESIGN_CHOICES: Record<ChatDesignChoice, { label: string; hint: string }> = {
  pref: { label: 'Saved layout', hint: 'No test: the chat layout saved in the list menu (default: Rule)' },
  split: { label: 'Split', hint: 'Yours: tinted rounded bubble on the right. Agent: plain full-width text on the left, no box' },
  mirror: { label: 'Mirror rules', hint: 'Yours: narrow, a thick rule on the RIGHT edge. Agent: wide, a thick purple rule on the left edge' },
  band: { label: 'Prompt band', hint: 'Yours: a square full-width band with top and bottom lines. Agent: pushed to the right, indented, with a left rule' },
  pill: { label: 'Pill and card', hint: 'Yours: a small pill on the right. Agent: a left card with border and shadow' },
  lanes: { label: 'Two lanes', hint: 'Both narrow: yours in a dashed box on the right with no name, the agent in a filled box on the left' },
  glyph: { label: 'Glyph gutter', hint: 'No name line: a glyph tells the sender. Yours in an outlined box on the right, the agent plain on the left' },
};

export function isChatDesignChoice(value: string): value is ChatDesignChoice {
  return value === 'pref' || CHAT_DESIGN_IDS.some((id) => id === value);
}
