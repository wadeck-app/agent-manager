import { Notice, Popover, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { requestFill } from './fillRequests.js';
import { useJump } from './jumpToMessage.js';
import { OlderFooter } from './OlderFooter.js';
import { StickyMessageLine } from './StickyMessageLine.js';
import type { MyMessagesView } from './myMessagesStore.js';

/** Messages listed in the popup of a gutter icon. */
export const GUTTER_LIST = 5;
const NO_COMPOSER = 'The message box is not on the page, so the message could not be put in it.';

export interface GutterPopupProps {
  sessionId: string;
  view: MyMessagesView;
  /** Where the icon was clicked (viewport pixels); undefined: closed. */
  anchor: { x: number; y: number } | undefined;
  onClose: () => void;
}

/** The small popup of a gutter icon (Recent locations style): your last messages with Show (scroll the log) and Reuse (put in the field). */
export function GutterPopup({ sessionId, view, anchor, onClose }: GutterPopupProps) {
  const { jump, note } = useJump();
  const [composerNote, setComposerNote] = useState<string | undefined>(undefined);
  if (view.phase !== 'ready' || anchor === undefined) {
    return null;
  }
  return (
    <Popover anchorPoint={anchor} open onOpenChange={(open) => (open ? undefined : onClose())} ariaLabel="Your last messages" width="lg" side="right" align="start">
      <VerticalStack gap="gap-1" data-my-messages-popup="">
        <Text size="xs" tone="muted" text="Your last messages" />
        {view.messages.items.slice(0, GUTTER_LIST).map((message) => (
          <StickyMessageLine
            key={message.key}
            message={message}
            onShow={(key) => {
              jump(key);
            }}
            onReuse={(text) => setComposerNote(requestFill(sessionId, text) ? undefined : NO_COMPOSER)}
          />
        ))}
        <OlderFooter messages={view.messages} loadingOlder={view.loadingOlder} onLoadOlder={view.loadOlder} />
        {note === undefined ? null : <Notice variant="warning" label={note} />}
        {composerNote === undefined ? null : <Notice variant="warning" label={composerNote} />}
      </VerticalStack>
    </Popover>
  );
}
