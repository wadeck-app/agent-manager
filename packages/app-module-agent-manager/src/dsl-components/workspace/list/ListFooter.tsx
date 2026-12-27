import { ButtonAction, HorizontalStack } from '@wadeck-app/dsl-ui';
import { NewGroupControl } from './NewGroupControl.js';

/**
 * The action bar of the list pane: New session and (Tree and Custom only) New group, always visible under the list (the list scrolls above it, the bar never
 * does), so the main actions of the page are at the same place with 3 sessions and with 300, and not in the crowded toolbar. Quiet on purpose, like the small
 * buttons of Herdr (no solid fill): the base secondary button at the small size. It is part of the list pane, so the detail pane never moves it, and below the
 * lg breakpoint (where the detail replaces the list) it goes away with the list. It is the positioned ancestor of the New group popup, which opens above it.
 */
export function ListFooter({ onNewSession, onResumePast, onNewGroup }: { onNewSession: () => void; /** Opens the "Resume a past session" dialog. Absent: no such button. */ onResumePast?: () => void; /** Creates a custom group with this name; resolves true when it was created. Absent: no New group button (only the Tree and Custom lists show groups). */ onNewGroup?: (name: string) => Promise<boolean> }) {
  return (
    <HorizontalStack data-list-footer="" gap="gap-2" padding="sm" wrap>
      <ButtonAction variant="secondary" size="sm" icon="plus" label="New session" onClick={onNewSession} />
      {onResumePast === undefined ? null : <ButtonAction variant="secondary" size="sm" icon="history" label="Resume a past session" onClick={onResumePast} />}
      {onNewGroup === undefined ? null : <NewGroupControl onCreate={onNewGroup} />}
    </HorizontalStack>
  );
}
