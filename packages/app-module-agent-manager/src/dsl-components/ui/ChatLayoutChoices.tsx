import { RadioGroup } from '@wadeck-app/dsl-ui';
import { CHAT_LAYOUT_CHOICES, CHAT_LAYOUT_IDS, DEFAULT_CHAT_LAYOUT } from '../logic/log/chatLayoutPref.js';
import { useChatLayoutControl } from './ChatLayoutContext.js';

/**
 * The radio group of the chat layouts, one line of description each. Used by the list menu (Chat section) and by the log filter popup: both edit the same saved
 * value (ChatLayoutContext), so a pick in one shows in the other and in the log at once. There is no reset button: the default is named in its own label.
 */
export function ChatLayoutChoices({ name }: { name: string }) {
  const { layout, setLayout } = useChatLayoutControl();

  const options = CHAT_LAYOUT_IDS.map((id) => ({
    value: id,
    label: id === DEFAULT_CHAT_LAYOUT ? `${CHAT_LAYOUT_CHOICES[id].label} (default)` : CHAT_LAYOUT_CHOICES[id].label,
    description: CHAT_LAYOUT_CHOICES[id].hint,
  }));

  return (
    <RadioGroup
      options={options}
      value={layout}
      onChange={(value) => {
        const next = CHAT_LAYOUT_IDS.find((id) => id === value);
        if (next === undefined) {
          throw new Error(`ChatLayoutChoices: RadioGroup returned "${value}", not one of ${CHAT_LAYOUT_IDS.join(', ')}`);
        }
        setLayout(next);
      }}
      label="Chat layout"
    />
  );
}
