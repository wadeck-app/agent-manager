import { useEffect, useRef } from 'react';

/**
 * Ctrl+E anywhere in the detail pane (the log or the field) asks the composer of that session to open the Recent locations popup of the variant `recent`.
 * An event, not a state: the composer that listens answers it once.
 */
type Listener = (sessionId: string) => void;
const listeners = new Set<Listener>();

export function requestOpenRecent(sessionId: string): void {
  listeners.forEach((listener) => listener(sessionId.toLowerCase()));
}

/** Calls `onRequest` for each request aimed at this session. */
export function useOpenRecentRequests(sessionId: string, enabled: boolean, onRequest: () => void): void {
  const latest = useRef(onRequest);
  latest.current = onRequest;
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const own = sessionId.toLowerCase();
    const listener: Listener = (target) => {
      if (target === own) {
        latest.current();
      }
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [sessionId, enabled]);
}

/** Ctrl+E (or Cmd+E) pressed inside the detail pane of this session asks for the popup. Only while `enabled` (the variant `recent`). */
export function useRecentShortcut(sessionId: string, enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const onKey = (event: KeyboardEvent): void => {
      const inside = event.target instanceof Element && event.target.closest('[data-agent-detail]') !== null;
      if (inside && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'e') {
        event.preventDefault();
        requestOpenRecent(sessionId);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sessionId, enabled]);
}
