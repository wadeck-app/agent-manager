import { ButtonAction } from '@wadeck-app/dsl-ui';
import { PanelPopover } from '@/dsl-components/ui/PanelPopover.js';
import { MessageHistoryPanel } from './MessageHistoryPanel.js';
import type { MyMessagesView } from './myMessagesStore.js';

export interface HistoryButtonProps {
  view: MyMessagesView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (text: string) => void;
  /** The composer is not usable (blocked session): the button waits too. */
  inactive: boolean;
}

/** The history button by the field (variant `search`): opens the search over your messages above the composer; Ctrl+R in the field does the same. */
export function HistoryButton({ view, open, onOpenChange, onPick, inactive }: HistoryButtonProps) {
  return (
    <PanelPopover
      trigger={<ButtonAction iconOnly icon="history" variant="ghost" size="sm" label="Search your previous messages (Ctrl+R)" ariaLabel="Your previous messages" disabled={inactive} />}
      open={open}
      onOpenChange={onOpenChange}
      label="Your previous messages"
      focusOnOpen='input[role="combobox"]'
      side="top"
      width="lg"
    >
      <MessageHistoryPanel
        view={view}
        onPick={(text) => {
          onOpenChange(false);
          onPick(text);
        }}
      />
    </PanelPopover>
  );
}
