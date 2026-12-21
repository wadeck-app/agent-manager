import { useSyncExternalStore } from 'react';
import type { MyMessages } from '@/dsl-components/logic/myMessages.js';

/** What the variants of the A/B test `my-messages` can show: the log is still loading, it failed, or here are the messages. */
export type MyMessagesView =
  | { phase: 'loading' }
  | { phase: 'error'; message: string; hint: string }
  | {
      phase: 'ready';
      messages: MyMessages;
      /** Older entries are being loaded (the button of the list is busy). */
      loadingOlder: boolean;
      /** Loads one more page of older entries of the log (the same as scrolling to the top of it). */
      loadOlder: () => void;
    };

const LOADING: MyMessagesView = { phase: 'loading' };
const published = new Map<string, MyMessagesView>();
const listeners = new Set<() => void>();

const keyOf = (sessionId: string): string => sessionId.toLowerCase();

/** Called by the log viewer with what it holds (undefined when it unmounts or the variant is off). One source: the entries the log already read. */
export function publishMyMessages(sessionId: string, view: MyMessagesView | undefined): void {
  if (view === undefined) {
    published.delete(keyOf(sessionId));
  } else {
    published.set(keyOf(sessionId), view);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The messages of a session as the log published them; `loading` until the first answer (a list is never drawn empty while the log is still being read). */
export function useMyMessages(sessionId: string): MyMessagesView {
  return useSyncExternalStore(
    subscribe,
    () => published.get(keyOf(sessionId)) ?? LOADING,
    () => LOADING,
  );
}

/** Forgets everything published (tests). */
export function resetMyMessages(): void {
  published.clear();
  listeners.forEach((listener) => listener());
}
