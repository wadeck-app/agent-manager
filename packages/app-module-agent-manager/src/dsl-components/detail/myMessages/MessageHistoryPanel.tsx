import { FieldAutocomplete, Notice, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useMemo } from 'react';
import { OlderFooter } from './OlderFooter.js';
import type { MyMessagesView } from './myMessagesStore.js';

export interface MessageHistoryPanelProps {
  view: MyMessagesView;
  /** The user chose a message (Enter or a click): it is put in the field, never sent. */
  onPick: (text: string) => void;
}

/** The search over the messages the person sent (fzf / atuin style): type to filter, Up and Down move, Enter chooses. Every state of the log is said. */
export function MessageHistoryPanel({ view, onPick }: MessageHistoryPanelProps) {
  const items = view.phase === 'ready' ? view.messages.items : undefined;
  const options = useMemo(() => (items ?? []).map((item) => ({ value: item.key, label: item.line })), [items]);
  if (view.phase === 'loading') {
    return <Text live size="sm" tone="muted" text="Loading your messages..." />;
  }
  if (view.phase === 'error') {
    return <Notice variant="warning" label={`Your messages could not be read: ${view.message} ${view.hint}`} />;
  }
  const { messages } = view;
  return (
    <VerticalStack gap="gap-2" data-my-messages-panel="">
      {messages.items.length === 0 ? (
        <Text live size="sm" tone="muted" text="You have not sent a message in the loaded part of this log." />
      ) : (
        <FieldAutocomplete
          label="Search your messages"
          placeholder="Search, then Enter puts it in the field"
          helpText={`${messages.items.length} ${messages.items.length === 1 ? 'message' : 'messages'}, newest first. Nothing is sent.`}
          options={options}
          value=""
          showAllOnFocus
          strict
          onChange={(key) => {
            const chosen = messages.items.find((item) => item.key === key);
            if (chosen !== undefined) {
              onPick(chosen.text);
            }
          }}
        />
      )}
      <OlderFooter messages={messages} loadingOlder={view.loadingOlder} onLoadOlder={view.loadOlder} />
    </VerticalStack>
  );
}
