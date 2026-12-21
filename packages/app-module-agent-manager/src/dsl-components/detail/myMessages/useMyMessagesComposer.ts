import { useState, type KeyboardEvent, type RefObject } from 'react';
import { useMyMessagesVariant } from './MyMessagesContext.js';
import { useMyMessages, type MyMessagesView } from './myMessagesStore.js';
import type { MyMessagesVariant } from '@/dsl-components/logic/myMessagesAb.js';
import { useFieldFill, type FieldFill } from './useFieldFill.js';
import { useRecall } from './useRecall.js';

interface Input {
  sessionId: string;
  text: string;
  setText: (value: string) => void;
  field: RefObject<HTMLTextAreaElement | null>;
}

export interface MyMessagesComposer {
  variant: MyMessagesVariant;
  view: MyMessagesView;
  fill: FieldFill;
  /** The line under the field of the variant `recall`. */
  recallHint: string | undefined;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  /** True when the key was used (ArrowUp / ArrowDown of the variant `recall`, Ctrl+R of the variant `search`). */
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => boolean;
}

/** Everything the composer needs from the A/B test `my-messages`: the variant, the messages, the way to put one in the field, the keys. */
export function useMyMessagesComposer({ sessionId, text, setText, field }: Input): MyMessagesComposer {
  const variant = useMyMessagesVariant();
  const view = useMyMessages(sessionId);
  const fill = useFieldFill({ sessionId, text, setText, field });
  const recall = useRecall({ enabled: variant === 'recall', view, text, setText });
  const [searchOpen, setSearchOpen] = useState(false);
  const onKeyDown: MyMessagesComposer['onKeyDown'] = (event) => {
    if (variant === 'search' && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'r') {
      event.preventDefault();
      setSearchOpen(true);
      return true;
    }
    return recall.onKeyDown(event);
  };
  return { variant, view, fill, recallHint: variant === 'recall' ? recall.hint : undefined, searchOpen, setSearchOpen, onKeyDown };
}
