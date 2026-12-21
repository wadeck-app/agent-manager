import { useState, type KeyboardEvent } from 'react';
import { recallStep } from '@/dsl-components/logic/myMessages.js';
import type { MyMessagesView } from './myMessagesStore.js';

interface Input {
  enabled: boolean;
  view: MyMessagesView;
  text: string;
  setText: (value: string) => void;
}

export interface Recall {
  /** True when the key was used (the composer then does not handle it). */
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => boolean;
  /** The line under the field: what Up does, or where the cycle is. Undefined when the field holds a draft of its own (nothing to say). */
  hint: string | undefined;
}

/** ArrowUp / ArrowDown history of the field (variant `recall`): acts only on an empty field or on an unedited recalled message. */
export function useRecall({ enabled, view, text, setText }: Input): Recall {
  const [index, setIndex] = useState<number | undefined>(undefined);
  const texts = view.phase === 'ready' ? view.messages.items.map((item) => item.text) : [];
  const current = text === '' ? undefined : index;
  const recalling = current !== undefined && text === texts[current];
  const [atEnd, setAtEnd] = useState(false);

  const onKeyDown: Recall['onKeyDown'] = (event) => {
    if (!enabled || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) {
      return false;
    }
    // A message with several lines: the arrows first move the caret inside it, the cycle goes on at its first (Up) or last (Down) line.
    const before = event.currentTarget.value.slice(0, event.currentTarget.selectionStart);
    const after = event.currentTarget.value.slice(event.currentTarget.selectionEnd);
    if ((event.key === 'ArrowUp' && before.includes('\n')) || (event.key === 'ArrowDown' && after.includes('\n'))) {
      return false;
    }
    const step = recallStep({ text, index: current, messages: texts, key: event.key });
    if (step === undefined) {
      return false;
    }
    event.preventDefault();
    setText(step.text);
    setIndex(step.index);
    setAtEnd(step.atEnd === true);
    return true;
  };

  let hint: string | undefined;
  if (recalling) {
    const older = view.phase === 'ready' && view.messages.olderUnloaded ? ' Older entries of the log are not loaded: scroll the log up to load them.' : '';
    hint = atEnd ? `This is the oldest message loaded.${older}` : `Your message ${current + 1} of ${texts.length}. Up: older, Down: newer, edit it to stop.`;
  } else if (text === '') {
    if (view.phase === 'loading') {
      hint = 'Your previous messages are loading...';
    } else if (view.phase === 'error') {
      hint = `Your previous messages could not be read: ${view.message} ${view.hint}`;
    } else {
      hint = texts.length === 0 ? 'No message of yours in the loaded part of the log yet.' : 'Up: previous messages';
    }
  }
  return { onKeyDown, hint };
}
