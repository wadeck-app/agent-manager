import { useState, type RefObject } from 'react';
import { fillText } from '@/dsl-components/logic/myMessages.js';
import { useFillRequests } from './fillRequests.js';

interface Input {
  sessionId: string;
  text: string;
  setText: (value: string) => void;
  field: RefObject<HTMLTextAreaElement | null>;
}

export interface FieldFill {
  /** A message waiting for the answer of the user (the field holds a draft); undefined when nothing is asked. */
  pending: string | undefined;
  /** Puts a past message in the field: at once when the field is empty, else it asks (replace or add after the draft). Nothing is ever sent. */
  offer: (message: string) => void;
  choose: (mode: 'replace' | 'append') => void;
  cancel: () => void;
}

/** What a past message may do to the field of the composer. A draft is never overwritten silently: the user chooses, or cancels. */
export function useFieldFill({ sessionId, text, setText, field }: Input): FieldFill {
  const [pending, setPending] = useState<string | undefined>(undefined);
  const put = (value: string): void => {
    setText(value);
    setPending(undefined);
    field.current?.focus();
  };
  const offer = (message: string): void => {
    if (text.trim() === '') {
      put(message);
    } else {
      setPending(message);
    }
  };
  // The rail and the bar over the log reach the composer through this request.
  useFillRequests(sessionId, offer);
  return {
    pending,
    offer,
    choose: (mode) => {
      if (pending !== undefined) {
        put(fillText(text, pending, mode));
      }
    },
    cancel: () => setPending(undefined),
  };
}
