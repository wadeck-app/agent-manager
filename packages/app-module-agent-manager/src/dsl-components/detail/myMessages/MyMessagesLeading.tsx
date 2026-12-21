import { HistoryButton } from './HistoryButton.js';
import type { MyMessagesComposer } from './useMyMessagesComposer.js';

/** The history button by the field (variant `search`), in the slot of the paperclip. */
export function MyMessagesLeading({ mine, inactive }: { mine: MyMessagesComposer; inactive: boolean }) {
  return mine.variant === 'search' ? <HistoryButton view={mine.view} open={mine.searchOpen} onOpenChange={mine.setSearchOpen} onPick={mine.fill.offer} inactive={inactive} /> : null;
}
