import { HistoryButton } from './HistoryButton.js';
import { RecentButton } from './RecentButton.js';
import type { MyMessagesComposer } from './useMyMessagesComposer.js';

/** The button by the field for the variants `search` (history) and `recent` (Recent locations), in the slot of the paperclip. */
export function MyMessagesLeading({ mine, inactive }: { mine: MyMessagesComposer; inactive: boolean }) {
  if (mine.variant === 'search') {
    return <HistoryButton view={mine.view} open={mine.searchOpen} onOpenChange={mine.setSearchOpen} onPick={mine.fill.offer} inactive={inactive} />;
  }
  return mine.variant === 'recent' ? <RecentButton view={mine.view} open={mine.recentOpen} onOpenChange={mine.setRecentOpen} onUse={mine.fill.offer} inactive={inactive} /> : null;
}
