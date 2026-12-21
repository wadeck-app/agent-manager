import { ButtonAction, HorizontalStack, Text } from '@wadeck-app/dsl-ui';
import type { MyMessage } from '@/dsl-components/logic/myMessages.js';

interface LineProps {
  message: MyMessage;
  onShow: (key: string) => void;
  onReuse: (text: string) => void;
}

/** One message of the opened bar: its one-line preview, Show (scroll the log to it) and Reuse (put it in the field). */
export function StickyMessageLine({ message, onShow, onReuse }: LineProps) {
  return (
    <HorizontalStack gap="gap-2" align="items-center" itemSizes={['flex', undefined, undefined]} data-my-messages-line="">
      <Text text={message.line} size="sm" truncate tooltip={message.text.length > message.line.length ? message.text : false} />
      <ButtonAction size="sm" variant="ghost" icon="arrow-up" label="Show" ariaLabel={`Show in the log: ${message.line}`} onClick={() => onShow(message.key)} />
      <ButtonAction size="sm" variant="ghost" icon="pencil" label="Reuse" ariaLabel={`Put in the message box: ${message.line}`} onClick={() => onReuse(message.text)} />
    </HorizontalStack>
  );
}
