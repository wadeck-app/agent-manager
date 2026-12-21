/*
 * The A/B test `my-messages`: how the person gets back the messages they sent to the agent of the open detail pane. `off` changes nothing. Every other choice
 * reads the same list (logic/myMessages.ts, published by the log) and never sends anything: a choice only puts text in the field, after asking when the field
 * already holds a draft.
 */
export const MY_MESSAGES_AB_ID = 'my-messages';

export const MY_MESSAGES_VARIANTS = ['off', 'recall', 'search', 'chips', 'rail', 'sticky'] as const;
export type MyMessagesVariant = (typeof MY_MESSAGES_VARIANTS)[number];

export const DEFAULT_MY_MESSAGES: MyMessagesVariant = 'off';

export const MY_MESSAGES_CHOICES: Record<MyMessagesVariant, { label: string; hint: string }> = {
  off: { label: 'Off', hint: 'Nothing changes: no list of your messages' },
  recall: { label: 'Up arrow', hint: 'Like a shell: in an empty field, ArrowUp brings back your last message, again goes older, ArrowDown comes back. A field with a draft is left alone' },
  search: { label: 'History search', hint: 'A history button by the field, or Ctrl+R: a popover with a search field over your messages. Enter puts the chosen one in the field' },
  chips: { label: 'Recent chips', hint: 'Your last 3 messages as one-line chips above the field. Click puts one in the field; More opens the searchable list' },
  rail: { label: 'Outline rail', hint: 'A numbered rail beside the log, one dot per message you sent: hover reads it, click scrolls the log to it, the arrow puts it back in the field' },
  sticky: { label: 'Last sent bar', hint: 'A bar over the log with the last message you sent: Show scrolls the log to it, Reuse puts it in the field, the chevron lists the last 5' },
};
