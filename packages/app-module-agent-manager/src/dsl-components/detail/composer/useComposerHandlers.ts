import { type ClipboardEvent, type DragEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { MAX_FIELD_PX } from './composerLook.js';
import { sendProblem } from './limits.js';
import type { AttachedImage } from './types.js';

interface UseComposerHandlersParams {
  text: string;
  images: readonly AttachedImage[];
  limits: any;
  sending: boolean;
  attaching: number;
  block: any;
  action: any;
  priority: 'next' | 'now';
  onSend: (force?: 'now') => void | Promise<void>;
  onDraftAttach: (files: File[]) => Promise<void>;
  onDraftSetText: (value: string) => void;
  onDraftClear: () => void;
}

export interface ComposerHandlers {
  field: React.RefObject<HTMLTextAreaElement | null>;
  dragging: boolean;
  setDragging: (value: boolean) => void;
  inactive: boolean;
  problems: string[];
  setProblems: (value: string[]) => void;
  notes: string[];
  setNotes: (value: string[]) => void;
  pausedPress: boolean;
  setPausedPress: (value: boolean) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDragLeave: () => void;
  requestSend: (force?: 'now') => void;
  doSend: (force?: 'now') => Promise<void>;
}

export function useComposerHandlers({
  text,
  images,
  limits,
  sending,
  attaching,
  block,
  action,
  priority,
  onSend,
  onDraftAttach,
  onDraftSetText,
  onDraftClear,
}: UseComposerHandlersParams): ComposerHandlers {
  const field = useRef<HTMLTextAreaElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [pausedPress, setPausedPress] = useState(false);

  // The field grows with its text up to MAX_FIELD_PX. A height set through the DOM is allowed by the content-security policy.
  useEffect(() => {
    const element = field.current;
    if (element !== null) {
      element.style.height = 'auto';
      element.style.height = `${Math.min(element.scrollHeight, MAX_FIELD_PX)}px`;
    }
  }, [text]);

  // The user pressed Enter while an action of the header ran: the draft stays, and the reason is said under the field until the action ends.
  useEffect(() => {
    if (action === undefined) {
      setPausedPress(false);
    }
  }, [action]);

  const inactive = block !== undefined;

  const doSendImpl = async (force?: 'now'): Promise<void> => {
    setProblems([]);
    setNotes([]);
    await onSend(force);
  };

  const requestSend = (force?: 'now'): void => {
    if (block === undefined && action !== undefined) {
      setPausedPress(true);
    }
    if (block !== undefined || sending || attaching > 0 || action !== undefined) {
      return;
    }
    const problem = limits === undefined ? 'The limits of the server are not known yet.' : sendProblem(text, images, limits);
    if (problem !== undefined) {
      setProblems([problem]);
      return;
    }
    setProblems([]);
    // Priority 'now' sends directly: choosing "Interrupt now" was the user's explicit confirmation (the chip's tooltip says what is lost). The server still
    // requires confirmNow: true for it, which useSendReply sets for exactly this case.
    void doSendImpl(force);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Escape') {
      event.currentTarget.blur();
    } else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      requestSend();
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const files = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith('image/'));
    if (files.length > 0) {
      event.preventDefault();
      void onDraftAttach(files);
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setDragging(false);
    if (!inactive && event.dataTransfer.files.length > 0) {
      void onDraftAttach(Array.from(event.dataTransfer.files));
    }
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setDragging(true);
  };

  const onDragLeave = (): void => {
    setDragging(false);
  };

  return {
    field,
    dragging,
    setDragging,
    inactive,
    problems,
    setProblems,
    notes,
    setNotes,
    pausedPress,
    setPausedPress,
    onKeyDown,
    onPaste,
    onDrop,
    onDragOver,
    onDragLeave,
    requestSend,
    doSend: doSendImpl,
  };
}
