/**
 * @fork
 * @upstream PendingMessageBody
 * @lacks formatting message text with preserving whitespace and wrapping long words, plus error display with custom styling
 * @considered Text, VerticalStack
 */

import { VerticalStack } from '@wadeck-app/dsl-ui';
import type { PendingMessage } from '../../../commons/pendingMessageTypes.js';

// Message text: preserves pre-formatted content with wrapping, plus error message in red
const MESSAGE_TEXT = 'whitespace-pre-wrap break-words text-sm leading-am-log';
const ERROR_TEXT = 'text-xs text-hue-red';

export function PendingMessageBody({ message, problem }: { message: PendingMessage; problem: boolean }) {
  return (
    <VerticalStack gap="gap-1">
      <div className={MESSAGE_TEXT}>
        {message.text === '' ? `${message.imageCount} image(s)` : message.text}
      </div>
      {problem && message.error !== undefined ? (
        <div className={ERROR_TEXT}>{message.error}</div>
      ) : null}
    </VerticalStack>
  );
}
