import { useEffect, useRef } from 'react';

/**
 * A control outside the composer (the rail and the bar over the log) asks it to put a past message in the field. A request is an event, not a state: the
 * composer of that session answers it (it asks the user when the field holds a draft); with no composer mounted nobody answers and the caller is told.
 */
type Listener = (sessionId: string, text: string) => void;
const listeners = new Set<Listener>();

/** True when a composer took the request. */
export function requestFill(sessionId: string, text: string): boolean {
  const before = listeners.size;
  listeners.forEach((listener) => listener(sessionId.toLowerCase(), text));
  return before > 0;
}

/** Calls `onRequest` for each request aimed at this session. */
export function useFillRequests(sessionId: string, onRequest: (text: string) => void): void {
  const latest = useRef(onRequest);
  latest.current = onRequest;
  useEffect(() => {
    const own = sessionId.toLowerCase();
    const listener: Listener = (target, text) => {
      if (target === own) {
        latest.current(text);
      }
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [sessionId]);
}
