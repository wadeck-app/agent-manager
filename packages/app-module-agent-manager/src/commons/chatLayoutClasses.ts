/**
 * Tailwind classes for chat layout variants.
 * Extracted from business logic to separate styling concerns.
 */

export const CHAT_LAYOUT_CLASSES = {
  block: 'group relative',
  headerName: 'text-am-xs font-medium text-muted',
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
      name: 'text-am-xs font-semibold uppercase tracking-wide text-muted',
    },
    assistant: {
      outer: 'flex',
      card: 'group relative flex w-full flex-col gap-1 border-l-2 py-1 pl-3 pr-2',
      tone: 'border-hue-purple',
      leadClass: '',
      name: 'text-am-xs font-semibold uppercase tracking-wide text-muted',
    },
  },
};

/** The ids of the chat layouts (the same list as logic/chatLayoutPref.ts, which commons cannot import). */
export type ChatLayoutId = 'rule' | 'bubbles' | 'claude-ai' | 'terminal';

/** The classes of one layout, by its id (the table above is keyed by camelCase names). */
export function chatClassesOf(id: ChatLayoutId) {
  return id === 'claude-ai' ? CHAT_LAYOUT_CLASSES.claudeAi : CHAT_LAYOUT_CLASSES[id];
}
