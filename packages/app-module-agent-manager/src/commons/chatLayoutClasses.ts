/**
 * Tailwind classes for chat layout variants.
 * Extracted from business logic to separate styling concerns.
 */

export const CHAT_LAYOUT_CLASSES = {
  block: 'group relative',
  headerName: 'text-xs font-medium text-muted',
  ruleCard: 'group relative flex w-full flex-col gap-1 border-l-2 py-1 pl-3 pr-2',
  lineCard: 'group relative flex w-full items-start gap-2 px-2 py-0.5',

  bubbles: {
    column: '',
    gap: 'gap-2',
    interrupt: 'border-warning bg-primary-light',
    user: {
      outer: 'flex justify-end',
      card: 'group relative flex max-w-am-prose flex-col gap-1 rounded-lg border px-3.5 py-2.5',
      tone: 'border-transparent bg-primary-light',
      leadClass: '',
    },
    assistant: {
      outer: 'flex justify-start',
      card: 'group relative flex max-w-am-prose flex-col gap-1 rounded-lg border px-3.5 py-2.5',
      tone: 'border-border',
      leadClass: '',
    },
  },

  claudeAi: {
    column: 'mx-auto w-full max-w-[76ch]',
    gap: 'gap-5',
    interrupt: 'ring-1 ring-warning',
    user: {
      outer: 'flex justify-end',
      card: 'group relative max-w-[80%] rounded-2xl px-4 py-2',
      tone: 'bg-muted-bg',
      leadClass: '',
    },
    assistant: {
      outer: 'flex',
      card: 'group relative w-full px-1',
      tone: '',
      leadClass: '',
    },
  },

  terminal: {
    column: 'w-full',
    gap: 'gap-1.5',
    interrupt: 'ring-1 ring-warning',
    user: {
      outer: 'flex',
      card: 'group relative flex w-full items-start gap-2 px-2 py-0.5 rounded-sm',
      tone: 'bg-muted-bg',
      leadClass: 'text-primary',
    },
    assistant: {
      outer: 'flex',
      card: 'group relative flex w-full items-start gap-2 px-2 py-0.5',
      tone: '',
      leadClass: 'text-hue-purple',
    },
  },

  rule: {
    column: 'w-full',
    gap: 'gap-3',
    interrupt: 'border-warning',
    user: {
      outer: 'flex',
      card: 'group relative flex w-full flex-col gap-1 border-l-2 py-1 pl-3 pr-2',
      tone: 'border-primary bg-primary-light',
      leadClass: '',
      name: 'text-xs font-semibold uppercase tracking-wide text-muted',
    },
    assistant: {
      outer: 'flex',
      card: 'group relative flex w-full flex-col gap-1 border-l-2 py-1 pl-3 pr-2',
      tone: 'border-hue-purple',
      leadClass: '',
      name: 'text-xs font-semibold uppercase tracking-wide text-muted',
    },
  },

  // The A/B test chat-message-design (logic/chatDesignAb.ts): `bare` rows are a plain div (no Card: its border, shadow, padding and surface would fight these classes).
  split: {
    column: 'w-full',
    gap: 'gap-4',
    interrupt: 'ring-1 ring-warning',
    user: {
      outer: 'flex justify-end',
      card: 'group relative flex max-w-[72%] flex-col gap-1 rounded-2xl rounded-br-sm px-4 py-2.5',
      tone: 'bg-primary-light',
      leadClass: '',
      bare: true,
    },
    assistant: {
      outer: 'flex justify-start',
      card: 'group relative flex w-full flex-col gap-1 pr-10',
      tone: '',
      leadClass: '',
      bare: true,
    },
  },

  mirror: {
    column: 'w-full',
    gap: 'gap-4',
    interrupt: 'ring-1 ring-warning',
    user: {
      outer: 'flex justify-end',
      card: 'group relative flex max-w-[60%] flex-col gap-1 rounded-l-md border-r-4 py-1.5 pl-3 pr-3',
      tone: 'border-primary bg-primary-light',
      leadClass: '',
      bare: true,
    },
    assistant: {
      outer: 'flex justify-start',
      card: 'group relative flex max-w-[88%] flex-col gap-1 border-l-4 py-1 pl-3 pr-2',
      tone: 'border-hue-purple',
      leadClass: '',
      bare: true,
    },
  },

  band: {
    column: 'w-full',
    gap: 'gap-3',
    interrupt: 'ring-1 ring-warning',
    user: {
      outer: 'flex',
      card: 'group relative flex w-full flex-col gap-1 border-y px-4 py-2',
      tone: 'border-primary bg-primary-light',
      leadClass: '',
      bare: true,
    },
    assistant: {
      outer: 'flex justify-end',
      card: 'group relative flex w-[calc(100%-3rem)] flex-col gap-1 border-l-2 pl-4 pr-2',
      tone: 'border-hue-purple',
      leadClass: '',
      bare: true,
    },
  },

  pill: {
    column: 'w-full',
    gap: 'gap-3',
    interrupt: 'ring-1 ring-warning',
    user: {
      outer: 'flex justify-end',
      card: 'group relative flex max-w-[55%] flex-col gap-0.5 rounded-3xl px-5 py-2',
      tone: 'bg-primary-light',
      leadClass: '',
      bare: true,
    },
    assistant: {
      outer: 'flex justify-start',
      card: 'group relative flex max-w-[92%] flex-col gap-1 rounded-lg border px-4 py-3 shadow-sm',
      tone: 'border-border bg-surface',
      leadClass: '',
      bare: true,
    },
  },

  lanes: {
    column: 'w-full',
    gap: 'gap-3',
    interrupt: 'ring-1 ring-warning',
    user: {
      outer: 'flex justify-end',
      card: 'group relative flex max-w-[40%] flex-col gap-1 rounded-md border border-dashed px-3 py-2',
      tone: 'border-primary',
      leadClass: '',
      bare: true,
    },
    assistant: {
      outer: 'flex justify-start',
      card: 'group relative flex max-w-[62%] flex-col gap-1 rounded-lg px-4 py-3',
      tone: 'bg-muted-bg',
      leadClass: '',
      bare: true,
    },
  },

  glyph: {
    column: 'w-full',
    gap: 'gap-3',
    interrupt: 'ring-1 ring-warning',
    user: {
      outer: 'flex justify-end',
      card: 'group relative flex max-w-[66%] items-start gap-2 rounded-xl border px-3 py-2',
      tone: 'border-primary',
      leadClass: 'text-primary font-semibold',
      bare: true,
    },
    assistant: {
      outer: 'flex justify-start',
      card: 'group relative flex w-full items-start gap-2 px-1 py-1',
      tone: '',
      leadClass: 'text-hue-purple',
      bare: true,
    },
  },
};

/** The ids of the saved chat layouts (the same list as logic/chatLayoutPref.ts, which commons cannot import). */
export type ChatLayoutPrefId = 'rule' | 'bubbles' | 'claude-ai' | 'terminal';
/** The designs of the A/B test chat-message-design (the same list as logic/chatDesignAb.ts). */
export type ChatDesignId = 'split' | 'mirror' | 'band' | 'pill' | 'lanes' | 'glyph';
/** The ids of the layouts the messages can be drawn with: the saved ones and the designs under test. */
export type ChatLayoutId = ChatLayoutPrefId | ChatDesignId;

/** The classes of one side (yours or the agent's) of a layout. */
export interface ChatSideClasses {
  outer: string;
  card: string;
  tone: string;
  leadClass: string;
  name?: string;
  /** A plain div instead of a Card: the classes draw everything. */
  bare?: boolean;
}

/** The classes of one layout. */
export interface ChatLayoutClasses {
  column: string;
  gap: string;
  interrupt: string;
  user: ChatSideClasses;
  assistant: ChatSideClasses;
}

/** The classes of one layout, by its id (the table above is keyed by camelCase names). */
export function chatClassesOf(id: ChatLayoutId): ChatLayoutClasses {
  return id === 'claude-ai' ? CHAT_LAYOUT_CLASSES.claudeAi : CHAT_LAYOUT_CLASSES[id];
}
