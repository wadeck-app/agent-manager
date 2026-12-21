import { ButtonAction, Notice, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { PanelPopover } from '@/dsl-components/ui/PanelPopover.js';
import { BookmarksList } from './BookmarksList.js';
import type { MyMessagesView } from './myMessagesStore.js';
import type { Bookmarks } from './useBookmarks.js';

export interface BookmarksButtonProps {
  sessionId: string;
  view: MyMessagesView;
  bookmarks: Bookmarks;
}

/** The top of the gutter in the bookmarks mode: the button that lists the bookmarks, and a warning icon when a mark was refused or the storage failed. */
export function BookmarksButton({ sessionId, view, bookmarks }: BookmarksButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <VerticalStack gap="gap-0" align="items-center" padding="sm">
      <PanelPopover
        trigger={<ButtonAction size="xs" variant="ghost" iconOnly icon="list" label={`Your bookmarks (${bookmarks.list.length})`} />}
        open={open}
        onOpenChange={setOpen}
        label="Your bookmarks"
        focusOnOpen="button"
        side="bottom"
        width="lg"
      >
        <VerticalStack gap="gap-2">
          <Text size="xs" tone="muted" text="Your bookmarks (kept in this browser, per session)" />
          <BookmarksList sessionId={sessionId} bookmarks={bookmarks.list} view={view} onRemove={bookmarks.remove} />
          {bookmarks.problem === undefined ? null : <Notice variant="warning" label={bookmarks.problem} />}
        </VerticalStack>
      </PanelPopover>
      {bookmarks.problem === undefined ? null : (
        <Tooltip content={bookmarks.problem} side="right">
          <ButtonAction size="xs" variant="ghost" iconOnly icon="triangle-alert" label="A bookmark problem" />
        </Tooltip>
      )}
      <Text text={bookmarks.problem ?? ''} live visuallyHidden />
    </VerticalStack>
  );
}
