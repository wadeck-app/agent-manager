import { ButtonAction, HorizontalStack, Notice, RelativeDate, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { requestFill } from './fillRequests.js';
import { useJump } from './jumpToMessage.js';
import { OlderFooter } from './OlderFooter.js';
import { StickyMessageLine } from './StickyMessageLine.js';
import type { MyMessagesView } from './myMessagesStore.js';

/** Messages listed when the bar is opened. */
export const STICKY_LIST = 5;
const NO_COMPOSER = 'The message box is not on the page, so the message could not be put in it.';

/** Variant `sticky`: a bar over the log with the last message you sent (Show scrolls the log to it, Reuse puts it in the field); the chevron lists the last 5. */
export function StickyLastMessage({ sessionId, view }: { sessionId: string; view: MyMessagesView }) {
  const [open, setOpen] = useState(false);
  const [composerNote, setComposerNote] = useState<string | undefined>(undefined);
  const { jump, note } = useJump();
  const reuse = (text: string): void => setComposerNote(requestFill(sessionId, text) ? undefined : NO_COMPOSER);
  if (view.phase === 'loading') {
    return <Text live size="xs" tone="muted" text="Your last message is loading..." />;
  }
  if (view.phase === 'error') {
    return <Notice variant="warning" label={`Your messages could not be read: ${view.message} ${view.hint}`} />;
  }
  const { messages } = view;
  const [last] = messages.items;
  if (last === undefined) {
    return <Text live size="xs" tone="muted" text="You have not sent a message in the loaded part of this log." />;
  }
  return (
    <VerticalStack gap="gap-1" role="region" ariaLabel="Your last message" data-my-messages-sticky="">
      <HorizontalStack gap="gap-2" align="items-center" itemSizes={[undefined, 'flex', undefined]}>
        <Text size="xs" tone="muted" text="You sent" />
        <HorizontalStack gap="gap-2" align="items-center" itemSizes={['flex', undefined]}>
          <Text text={last.line} size="sm" truncate tooltip={last.text.length > last.line.length ? last.text : false} />
          {last.at === undefined ? null : <RelativeDate date={last.at} tooltip />}
        </HorizontalStack>
        <HorizontalStack gap="gap-1" align="items-center">
          <ButtonAction size="sm" variant="ghost" icon="arrow-up" label="Show" ariaLabel="Show your last message in the log" onClick={() => jump(last.key)} />
          <ButtonAction size="sm" variant="ghost" icon="pencil" label="Reuse" ariaLabel="Put your last message in the message box" onClick={() => reuse(last.text)} />
          <ButtonAction
            size="sm"
            variant="ghost"
            iconOnly
            icon={open ? 'chevron-up' : 'chevron-down'}
            label={open ? 'Hide your previous messages' : `Show your last ${Math.min(STICKY_LIST, messages.items.length)} messages`}
            ariaExpanded={open}
            onClick={() => setOpen(!open)}
          />
        </HorizontalStack>
      </HorizontalStack>
      {open ? (
        <VerticalStack gap="gap-1" role="group" ariaLabel="Your last messages">
          {messages.items.slice(0, STICKY_LIST).map((message) => (
            <StickyMessageLine key={message.key} message={message} onShow={jump} onReuse={reuse} />
          ))}
          <OlderFooter messages={messages} loadingOlder={view.loadingOlder} onLoadOlder={view.loadOlder} />
        </VerticalStack>
      ) : null}
      {note === undefined ? null : <Notice variant="warning" label={note} />}
      {composerNote === undefined ? null : <Notice variant="warning" label={composerNote} />}
    </VerticalStack>
  );
}
