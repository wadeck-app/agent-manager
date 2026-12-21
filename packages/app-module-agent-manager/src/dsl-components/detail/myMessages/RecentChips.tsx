import { ChipButton, HorizontalStack, Text, Tooltip } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { oneLine } from '@/dsl-components/logic/myMessages.js';
import { PanelPopover } from '@/dsl-components/ui/PanelPopover.js';
import { MessageHistoryPanel } from './MessageHistoryPanel.js';
import type { MyMessagesView } from './myMessagesStore.js';

/** Chips shown above the field. */
export const RECENT_CHIPS = 3;
/** Characters of a chip: one short line; the tooltip and the list hold more. */
const CHIP_CHARS = 36;
/** The longest text of a chip tooltip. */
const TIP_CHARS = 400;

export interface RecentChipsProps {
  view: MyMessagesView;
  /** A chip or the list chose a message: it is put in the field, never sent. */
  onPick: (text: string) => void;
}

/** Variant `chips`: your last 3 messages as one-line chips above the field; "More" opens the searchable list. Loading, failure and "nothing yet" are said in words. */
export function RecentChips({ view, onPick }: RecentChipsProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  if (view.phase === 'loading') {
    return <Text live size="xs" tone="muted" text="Your previous messages are loading..." />;
  }
  if (view.phase === 'error') {
    return <Text live size="xs" tone="danger" text={`Your previous messages could not be read: ${view.message} ${view.hint}`} />;
  }
  const { items } = view.messages;
  if (items.length === 0) {
    return <Text live size="xs" tone="muted" text="No message of yours in the loaded part of the log yet." />;
  }
  return (
    <HorizontalStack gap="gap-1" align="items-center" wrap role="group" ariaLabel="Your last messages" data-my-messages-chips="">
      <Text size="xs" tone="muted" text="Your last messages:" />
      {items.slice(0, RECENT_CHIPS).map((item) => (
        <Tooltip key={item.key} content={oneLine(item.text, TIP_CHARS)} side="top">
          <ChipButton aria-label={`Use your message: ${item.line}`} onClick={() => onPick(item.text)}>
            <Text text={oneLine(item.text, CHIP_CHARS)} size="xs" />
          </ChipButton>
        </Tooltip>
      ))}
      <PanelPopover
        trigger={
          <ChipButton aria-label="More of your messages" onClick={() => setMoreOpen(!moreOpen)}>
            <Text text={view.messages.items.length > RECENT_CHIPS || view.messages.olderUnloaded ? 'More...' : 'Search...'} size="xs" />
          </ChipButton>
        }
        open={moreOpen}
        onOpenChange={setMoreOpen}
        label="Your messages"
        focusOnOpen='input[role="combobox"]'
        side="top"
        width="lg"
      >
        <MessageHistoryPanel
          view={view}
          onPick={(text) => {
            setMoreOpen(false);
            onPick(text);
          }}
        />
      </PanelPopover>
    </HorizontalStack>
  );
}
