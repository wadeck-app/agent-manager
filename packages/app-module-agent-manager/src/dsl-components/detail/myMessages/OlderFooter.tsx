import { ButtonAction, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { MY_MESSAGES_CAP, type MyMessages } from '@/dsl-components/logic/myMessages.js';

/** The sentence about what the list does not hold, and the way to load more: the list never pretends to be complete. */
export function olderSentence(messages: MyMessages): string {
  const parts: string[] = [];
  if (messages.hiddenLoaded > 0) {
    parts.push(`${messages.hiddenLoaded} older ${messages.hiddenLoaded === 1 ? 'message' : 'messages'} of the loaded log not shown (the last ${MY_MESSAGES_CAP} are listed).`);
  }
  if (messages.olderUnloaded) {
    parts.push('The log has older entries that are not loaded: more messages of yours may be there.');
  }
  return parts.join(' ');
}

export interface OlderFooterProps {
  messages: MyMessages;
  loadingOlder: boolean;
  onLoadOlder: () => void;
}

/** Under a list of messages: what is left out, and "Load older entries" when the log can give more. Nothing when the list is complete. */
export function OlderFooter({ messages, loadingOlder, onLoadOlder }: OlderFooterProps) {
  const sentence = olderSentence(messages);
  if (sentence === '') {
    return null;
  }
  return (
    <VerticalStack gap="gap-1" align="items-start">
      <Text size="xs" tone="muted" text={sentence} data={{ 'my-messages-older': '' }} />
      {messages.olderUnloaded ? <ButtonAction size="sm" variant="secondary" icon="history" label="Load older entries" loading={loadingOlder} onClick={onLoadOlder} /> : null}
    </VerticalStack>
  );
}
