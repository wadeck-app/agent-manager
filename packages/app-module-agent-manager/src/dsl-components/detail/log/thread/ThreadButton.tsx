import { IconButton, HorizontalStack } from '@wadeck-app/dsl-ui';
import type { ThreadAnchor } from '#dsl-components/detail/deps.js';

export const THREAD_TOOLTIP = 'Start a thread from this message';

/**
 * The Thread action of a message row: always visible, at the top right of the row (the row puts it last and pushes it to the right edge). Opens a side thread
 * that knows the conversation up to this message. A message that cannot be an anchor shows the button off, with the reason in its tooltip (never a control that
 * is not there without explanation).
 */
export function ThreadButton({ anchor, onThread }: { anchor: ThreadAnchor; onThread: (anchor: Extract<ThreadAnchor, { kind: 'ok' }>) => void }) {
  const blocked = anchor.kind === 'blocked';
  return (
    <HorizontalStack justify="justify-end" data-thread-action="">
      <IconButton
        size="icon-sm"
        aria-label="Thread"
        tooltip={blocked ? `Thread: ${anchor.reason}` : THREAD_TOOLTIP}
        disabled={blocked}
        onClick={() => anchor.kind === 'ok' && onThread(anchor)}
        icon="message-square-share"
      />
    </HorizontalStack>
  );
}
