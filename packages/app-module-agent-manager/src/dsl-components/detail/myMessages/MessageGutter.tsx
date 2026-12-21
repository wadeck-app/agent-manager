import { ButtonAction, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { useRef, useState } from 'react';
import { MarkSlot } from '@/dsl-forks/MarkSlot.js';
import { MarkTrack } from '@/dsl-forks/MarkTrack.js';
import { oneLine } from '@/dsl-components/logic/myMessages.js';
import { BookmarksButton } from './BookmarksButton.js';
import { GutterPopup } from './GutterPopup.js';
import { NarrowState, narrowStateOf } from './NarrowState.js';
import type { MyMessagesView } from './myMessagesStore.js';
import { useBookmarks } from './useBookmarks.js';
import { useRowGeometry } from './useRowGeometry.js';

/** The longest text of an icon tooltip. */
const TIP_CHARS = 400;

export interface MessageGutterProps {
  sessionId: string;
  view: MyMessagesView;
  /** `list` (variant gutter): an icon opens the list of your last messages. `bookmarks` (variant bookmarks): the flag numbers the message 1 to 9. */
  mode: 'list' | 'bookmarks';
}

/**
 * IntelliJ gutter: a narrow column left of the log, one icon on the row of each message you sent (nothing on the other rows). Hover reads the message; a click
 * opens a list (Show, Reuse) or, in the bookmarks mode, numbers the message. Icons are drawn only for rows on screen.
 */
export function MessageGutter({ sessionId, view, mode }: MessageGutterProps) {
  const track = useRef<HTMLDivElement | null>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | undefined>(undefined);
  const returnTo = useRef<HTMLElement | null>(null);
  const bookmarks = useBookmarks(sessionId);
  const state = narrowStateOf(view);
  const items = view.phase === 'ready' ? view.messages.items : [];
  const geometry = useRowGeometry(track, items.map((item) => item.key), view.phase === 'ready' && state === undefined);
  if (state !== undefined) {
    return <NarrowState state={state} label="Gutter of your messages" />;
  }
  const byKey = new Map(items.map((item) => [item.key, item]));
  return (
    <VerticalStack gap="gap-0" align="items-stretch">
      {mode === 'bookmarks' ? <BookmarksButton sessionId={sessionId} view={view} bookmarks={bookmarks} /> : null}
      <MarkTrack trackRef={track} kind="gutter" ariaLabel="Gutter of your messages">
        {geometry.marks
          .filter((mark) => mark.visible)
          .map((mark) => {
            const message = byKey.get(mark.key);
            const marked = bookmarks.list.find((bookmark) => bookmark.key === mark.key);
            if (message === undefined) {
              return null;
            }
            return (
              <MarkSlot key={mark.key} top={`${mark.topPx}px`} look="icon" markKey={mark.key}>
                <Tooltip content={oneLine(message.text, TIP_CHARS)} side="right">
                  {mode === 'list' ? (
                    <ButtonAction
                      size="xs"
                      variant="ghost"
                      iconOnly
                      icon="user"
                      label={`Your message ${message.number}: ${message.line}`}
                      onClick={() => {
                        returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                        const rect = track.current?.getBoundingClientRect();
                        setAnchor({ x: (rect?.right ?? 0) + 4, y: (rect?.top ?? 0) + mark.topPx });
                      }}
                    />
                  ) : (
                    <ButtonAction
                      size="xs"
                      variant={marked === undefined ? 'ghost' : 'secondary'}
                      {...(marked === undefined ? { iconOnly: true, icon: 'flag' } : {})}
                      label={marked === undefined ? `Bookmark your message ${message.number}: ${message.line}` : String(marked.number)}
                      ariaLabel={marked === undefined ? `Bookmark your message ${message.number}: ${message.line}` : `Remove bookmark ${marked.number}: ${message.line}`}
                      onClick={() => bookmarks.toggle(message.key, message.line)}
                    />
                  )}
                </Tooltip>
              </MarkSlot>
            );
          })}
      </MarkTrack>
      {mode === 'list' ? (
        <GutterPopup
          sessionId={sessionId}
          view={view}
          anchor={anchor}
          onClose={() => {
            setAnchor(undefined);
            returnTo.current?.focus();
          }}
        />
      ) : null}
    </VerticalStack>
  );
}
