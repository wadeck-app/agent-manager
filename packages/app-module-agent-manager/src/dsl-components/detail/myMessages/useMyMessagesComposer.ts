import { useState, type KeyboardEvent, type RefObject } from 'react';
import type { MyMessagesVariant } from '@/dsl-components/logic/myMessagesAb.js';
import { useMyMessagesVariant } from './MyMessagesContext.js';
import { useOpenRecentRequests } from './openRequests.js';
import { useMyMessages, type MyMessagesView } from './myMessagesStore.js';
import { useFieldFill, type FieldFill } from './useFieldFill.js';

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
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  recentOpen: boolean;
  setRecentOpen: (open: boolean) => void;
  /** True when the key was used (Ctrl+R of the variant `search`). Ctrl+E of the variant `recent` is handled for the whole pane (openRequests.ts). */
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => boolean;
}

/** Everything the composer needs from the A/B test `my-messages`: the variant, the messages, the way to put one in the field, the keys. */
export function useMyMessagesComposer({ sessionId, text, setText, field }: Input): MyMessagesComposer {
  const variant = useMyMessagesVariant();
  const view = useMyMessages(sessionId);
  const fill = useFieldFill({ sessionId, text, setText, field });
  const [searchOpen, setSearchOpen] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);
  useOpenRecentRequests(sessionId, variant === 'recent', () => setRecentOpen(true));
  const onKeyDown: MyMessagesComposer['onKeyDown'] = (event) => {
    if (variant === 'search' && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'r') {
      event.preventDefault();
      setSearchOpen(true);
      return true;
    }
    return false;
  };
  return { variant, view, fill, searchOpen, setSearchOpen, recentOpen, setRecentOpen, onKeyDown };
}
