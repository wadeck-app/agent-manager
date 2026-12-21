/*
 * The A/B test `my-messages`: how the person gets back the messages they sent to the agent of the open detail pane. `off` changes nothing. Every other choice
 * reads the same list (logic/myMessages.ts, published by the log) and never sends anything: a choice only puts text in the field, after asking when the field
 * already holds a draft. Each variant copies a feature of the IntelliJ editor.
 */
export const MY_MESSAGES_AB_ID = 'my-messages';

export const MY_MESSAGES_VARIANTS = ['off', 'search', 'sticky', 'gutter', 'stripe', 'scrollbar', 'recent', 'bookmarks'] as const;
export type MyMessagesVariant = (typeof MY_MESSAGES_VARIANTS)[number];

export const DEFAULT_MY_MESSAGES: MyMessagesVariant = 'off';

export const MY_MESSAGES_CHOICES: Record<MyMessagesVariant, { label: string; hint: string }> = {
  off: { label: 'Off', hint: 'Nothing changes: no list of your messages' },
  search: { label: 'History search', hint: 'A history button by the field, or Ctrl+R: a popover with a search field over your messages. Enter puts the chosen one in the field' },
  sticky: { label: 'Last sent bar', hint: 'A bar over the log with the last message you sent: Show scrolls the log to it, Reuse puts it in the field, the chevron lists the last 5' },
  gutter: { label: 'Gutter icons', hint: 'IntelliJ gutter: a narrow column left of the log with one icon on the row of each message you sent. Hover reads it, click opens a list with Show and Reuse' },
  stripe: { label: 'Error stripe', hint: 'IntelliJ error stripe: a thin ruler on the right of the log with a tick per message you sent, a band for what is on screen. Hover reads, click scrolls the log; the arrows step from message to message' },
  // Added 2026-12-21 (AGENT-72): the user wants the IntelliJ marks ON the scrollbar of the log, not in a column next to it. Id `scrollbar`; the other variants stay.
  scrollbar: { label: 'Scrollbar marks', hint: 'IntelliJ error stripe drawn over the scrollbar of the log: a tick per message you sent at its place, a band for what is on screen. Hover a tick reads it, click scrolls the log; F2 and Shift+F2 in the log step to the next and previous message' },
  recent: { label: 'Recent locations', hint: 'IntelliJ Recent Locations (Ctrl+E, in the field or the log): a filter, your messages with their age, the selected one in full below. Enter puts it in the field, Shift+Enter shows it in the log' },
  bookmarks: { label: 'Bookmarks', hint: 'IntelliJ bookmarks: click the gutter flag of a message you sent to number it 1 to 9 (kept in this browser, per session); the list button on top shows them with Show, Reuse and Remove' },
};
