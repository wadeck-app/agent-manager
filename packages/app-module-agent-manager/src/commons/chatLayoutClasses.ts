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

  // `bare` rows are a plain div (no Card: its border, shadow, padding and surface would fight these classes).
  mirror: {
    column: 'w-full',
    gap: 'gap-4',
    interrupt: 'border-warning',
    user: {
      outer: 'flex justify-end',
      card: 'group relative flex max-w-[60%] flex-col gap-1 rounded-l-md border-r-4 py-1.5 pl-3 pr-3',
      tone: 'border-primary bg-primary-light',
      leadClass: '',
      bare: true,
    },
    assistant: {
      outer: 'flex justify-start',
      // The 88% cap is on the wrapper (a flex item of the row, so the percentage is of the row): on the card it was of the shrink-to-fit wrapper, i.e. of the card's own content, and a short message wrapped with room on the right (measured live 2026-12-21: 232 px card, 263 px of text).
      wrapper: 'min-w-0 max-w-[88%]',
      card: 'group relative flex max-w-full flex-col gap-1 rounded-r-md border-l-4 py-1 pl-3 pr-3',
      // The fill is a veil of the text colour (follows the surface behind, light and dark): the fixed muted-bg token was only 3 points above the log in dark (AGENT-66).
      tone: 'border-hue-purple bg-hover-overlay',
      leadClass: '',
      bare: true,
    },
  },
};

/** The ids of the layouts the messages are drawn with: the saved ones (the same list as logic/log/chatLayoutPref.ts, which commons cannot import). */
export type ChatLayoutId = 'mirror' | 'rule' | 'bubbles' | 'claude-ai' | 'terminal';

/** The classes of one side (yours or the agent's) of a layout. */
export interface ChatSideClasses {
  outer: string;
  card: string;
  tone: string;
  leadClass: string;
  name?: string;
  /** A plain div instead of a Card: the classes draw everything. */
  bare?: boolean;
  /** Classes of the surface wrapper around the card (the row's flex item): the width cap lives here, so a percentage is of the row. */
  wrapper?: string;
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
