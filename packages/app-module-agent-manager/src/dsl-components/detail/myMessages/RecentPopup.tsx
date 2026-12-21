import { ButtonAction, FieldText, HorizontalStack, Notice, RelativeDate, ScrollArea, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState, type KeyboardEvent } from 'react';
import { filterMessages, oneLine } from '@/dsl-components/logic/myMessages.js';
import { useJump } from './jumpToMessage.js';
import { OlderFooter } from './OlderFooter.js';
import type { MyMessagesView } from './myMessagesStore.js';

/** Characters of a row of the list. */
const ROW_CHARS = 80;

export interface RecentPopupProps {
  view: MyMessagesView;
  /** Enter or Use: the message goes in the field (never sent). */
  onUse: (text: string) => void;
}

/**
 * IntelliJ Recent Locations (Ctrl+E): a filter on top, your messages newest first with their age, the selected one in full below. Up and Down move in the
 * list from the filter field, Enter puts the message in the field, Shift+Enter (or Show) scrolls the log to it. Loading, failure and "none" are said.
 */
export function RecentPopup({ view, onUse }: RecentPopupProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const { jump, note } = useJump();
  if (view.phase === 'loading') {
    return <Text live size="sm" tone="muted" text="Loading your messages..." />;
  }
  if (view.phase === 'error') {
    return <Notice variant="warning" label={`Your messages could not be read: ${view.message} ${view.hint}`} />;
  }
  const shown = filterMessages(view.messages.items, query);
  const current = shown[Math.min(selected, shown.length - 1)];
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected(Math.min(shown.length - 1, Math.max(0, selected + (event.key === 'ArrowDown' ? 1 : -1))));
    } else if (event.key === 'Enter' && current !== undefined) {
      event.preventDefault();
      if (event.shiftKey) {
        jump(current.key);
      } else {
        onUse(current.text);
      }
    }
  };
  return (
    <VerticalStack gap="gap-2" data-my-messages-recent="">
      <FieldText
        label="Filter your messages"
        hideLabel
        size="sm"
        placeholder="Filter your messages. Enter: use. Shift+Enter: show in the log"
        value={query}
        onChange={(value) => {
          setQuery(value);
          setSelected(0);
        }}
        onKeyDown={onKeyDown}
      />
      {view.messages.items.length === 0 ? (
        <Text live size="sm" tone="muted" text="You have not sent a message in the loaded part of this log." />
      ) : shown.length === 0 ? (
        <Text live size="sm" tone="muted" text={`None of your ${view.messages.items.length} messages matches "${query.trim()}".`} />
      ) : (
        <ScrollArea ariaLabel="Your messages, newest first" maxHeight="md">
          <VerticalStack gap="gap-0">
            {shown.map((message, index) => (
              <HorizontalStack key={message.key} gap="gap-2" align="items-center" itemSizes={['flex', undefined]}>
                <ButtonAction size="sm" variant={index === selected ? 'secondary' : 'ghost'} current={index === selected} label={oneLine(message.text, ROW_CHARS)} ariaLabel={`Select: ${message.line}`} onClick={() => setSelected(index)} />
                {message.at === undefined ? <Text text="" /> : <RelativeDate date={message.at} />}
              </HorizontalStack>
            ))}
          </VerticalStack>
        </ScrollArea>
      )}
      {current === undefined ? null : (
        <VerticalStack gap="gap-1" data-my-messages-preview="">
          <ScrollArea ariaLabel="The selected message, in full" maxHeight="sm" focusable>
            <Text text={current.text} wrap="preserve" size="sm" />
          </ScrollArea>
          <HorizontalStack gap="gap-1">
            <ButtonAction size="sm" variant="primary" icon="pencil" label="Use" ariaLabel="Put the selected message in the message box" onClick={() => onUse(current.text)} />
            <ButtonAction size="sm" variant="secondary" icon="arrow-up" label="Show in the log" onClick={() => jump(current.key)} />
          </HorizontalStack>
        </VerticalStack>
      )}
      {note === undefined ? null : <Notice variant="warning" label={note} />}
      <OlderFooter messages={view.messages} loadingOlder={view.loadingOlder} onLoadOlder={view.loadOlder} />
    </VerticalStack>
  );
}
