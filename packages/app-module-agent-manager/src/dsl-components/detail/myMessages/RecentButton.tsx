import { ButtonAction } from '@wadeck-app/dsl-ui';
import { PanelPopover } from '@/dsl-components/ui/PanelPopover.js';
import { RecentPopup } from './RecentPopup.js';
import type { MyMessagesView } from './myMessagesStore.js';

export interface RecentButtonProps {
  view: MyMessagesView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUse: (text: string) => void;
  /** The composer is not usable (blocked session): the button waits too. */
  inactive: boolean;
}

/** The button by the field of the variant `recent` (Ctrl+E does the same, in the field or the log): the focus goes to the filter on open and back to the button on close. */
export function RecentButton({ view, open, onOpenChange, onUse, inactive }: RecentButtonProps) {
  return (
    <PanelPopover
      trigger={<ButtonAction iconOnly icon="list" variant="ghost" size="sm" label="Recent messages of yours (Ctrl+E)" ariaLabel="Your recent messages" disabled={inactive} />}
      open={open}
      onOpenChange={onOpenChange}
      label="Your recent messages"
      focusOnOpen="input"
      side="top"
      width="lg"
    >
      <RecentPopup
        view={view}
        onUse={(text) => {
          onOpenChange(false);
          onUse(text);
        }}
      />
    </PanelPopover>
  );
}
