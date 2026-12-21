import { ButtonAction, HorizontalStack, Notice, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import type { Bookmark } from '@/dsl-components/logic/bookmarks.js';
import { requestFill } from './fillRequests.js';
import { useJump } from './jumpToMessage.js';
import type { MyMessagesView } from './myMessagesStore.js';

const NO_COMPOSER = 'The message box is not on the page, so the message could not be put in it.';
const NOT_LOADED = 'This message is not in the loaded part of the log: load older entries to use it.';

export interface BookmarksListProps {
  sessionId: string;
  bookmarks: readonly Bookmark[];
  view: MyMessagesView;
  onRemove: (key: string) => void;
}

/** The bookmarks of the session, numbered, with Show, Reuse and Remove. A bookmark whose message is not loaded keeps its preview and says why Show and Reuse are off. */
export function BookmarksList({ sessionId, bookmarks, view, onRemove }: BookmarksListProps) {
  const { jump, note } = useJump();
  const [composerNote, setComposerNote] = useState<string | undefined>(undefined);
  if (bookmarks.length === 0) {
    return <Text live size="sm" tone="muted" text="No bookmark yet. Click the flag next to a message you sent to number it." />;
  }
  const loaded = new Map((view.phase === 'ready' ? view.messages.items : []).map((item) => [item.key, item]));
  return (
    <VerticalStack gap="gap-1" data-my-messages-bookmarks="">
      {bookmarks.map((bookmark) => {
        const message = loaded.get(bookmark.key);
        return (
          <HorizontalStack key={bookmark.key} gap="gap-2" align="items-center" itemSizes={[undefined, 'flex', undefined, undefined, undefined]}>
            <Text text={String(bookmark.number)} weight="semibold" size="sm" />
            <Text text={bookmark.line} size="sm" truncate tooltip={message !== undefined && message.text.length > bookmark.line.length ? message.text : false} />
            <ButtonAction size="sm" variant="ghost" icon="arrow-up" label="Show" ariaLabel={`Show bookmark ${bookmark.number} in the log`} disabled={message === undefined} disabledReason={NOT_LOADED} onClick={() => jump(bookmark.key)} />
            <ButtonAction size="sm" variant="ghost" icon="pencil" label="Reuse" ariaLabel={`Put bookmark ${bookmark.number} in the message box`} disabled={message === undefined} disabledReason={NOT_LOADED} onClick={() => message !== undefined && setComposerNote(requestFill(sessionId, message.text) ? undefined : NO_COMPOSER)} />
            <ButtonAction size="sm" variant="ghost" iconOnly icon="x" label="Remove" ariaLabel={`Remove bookmark ${bookmark.number}`} onClick={() => onRemove(bookmark.key)} />
          </HorizontalStack>
        );
      })}
      {note === undefined ? null : <Notice variant="warning" label={note} />}
      {composerNote === undefined ? null : <Notice variant="warning" label={composerNote} />}
    </VerticalStack>
  );
}
