import { ButtonAction, ChipButton, ScrollArea, Spinner, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { oneLine } from '@/dsl-components/logic/myMessages.js';
import { useJump } from './jumpToMessage.js';
import { olderSentence } from './OlderFooter.js';
import type { MyMessagesView } from './myMessagesStore.js';

/** The longest text of a dot tooltip. */
const TIP_CHARS = 400;

/** Variant `rail`: an outline of the messages you sent, beside the log (like the outline of an editor): one numbered dot each, oldest at the top. Hover or focus reads it, click scrolls the log to it. */
export function MessageRail({ view }: { view: MyMessagesView }) {
  const { jump, note } = useJump();
  if (view.phase === 'loading') {
    return (
      <VerticalStack gap="gap-1" align="items-center" padding="sm" role="navigation" ariaLabel="Your messages">
        <Spinner size="sm" label="Loading your messages" />
      </VerticalStack>
    );
  }
  if (view.phase === 'error') {
    return (
      <VerticalStack gap="gap-1" align="items-center" padding="sm" role="navigation" ariaLabel="Your messages">
        <Tooltip content={`Your messages could not be read: ${view.message} ${view.hint}`} side="left">
          <ButtonAction size="xs" variant="ghost" iconOnly icon="triangle-alert" label="Your messages could not be read" />
        </Tooltip>
      </VerticalStack>
    );
  }
  const { messages, loadingOlder, loadOlder } = view;
  const oldestFirst = [...messages.items].reverse();
  const leftOut = olderSentence(messages);
  return (
    <VerticalStack gap="gap-1" align="items-center" padding="sm" role="navigation" ariaLabel="Your messages" data-my-messages-rail="">
      {leftOut === '' ? null : (
        <Tooltip content={leftOut} side="left">
          {messages.olderUnloaded ? (
            <ButtonAction size="xs" variant="ghost" iconOnly icon="history" label="Load older entries (more of your messages may be there)" loading={loadingOlder} onClick={loadOlder} />
          ) : (
            <Text size="xs" tone="muted" text={`+${messages.hiddenLoaded}`} />
          )}
        </Tooltip>
      )}
      {messages.items.length === 0 ? (
        <Tooltip content="You have not sent a message in the loaded part of this log." side="left">
          <Text size="xs" tone="muted" text="0" />
        </Tooltip>
      ) : (
        <ScrollArea ariaLabel="Your messages, oldest first" focusable>
          <VerticalStack gap="gap-1" align="items-center">
            {oldestFirst.map((message) => (
              <Tooltip key={message.key} content={oneLine(message.text, TIP_CHARS)} side="left">
                <ChipButton shape="pill" aria-label={`Message ${message.number}: ${message.line}. Show in the log`} onClick={() => jump(message.key)}>
                  <Text text={String(message.number)} size="xs" />
                </ChipButton>
              </Tooltip>
            ))}
          </VerticalStack>
        </ScrollArea>
      )}
      {/* The rail is too narrow for a sentence: a warning icon holds it (tooltip, also read out by the status line). */}
      {note === undefined ? null : (
        <Tooltip content={note} side="left">
          <ButtonAction size="xs" variant="ghost" iconOnly icon="triangle-alert" label="This message is not in the log right now" />
        </Tooltip>
      )}
      <Text text={note ?? ''} live visuallyHidden />
    </VerticalStack>
  );
}
