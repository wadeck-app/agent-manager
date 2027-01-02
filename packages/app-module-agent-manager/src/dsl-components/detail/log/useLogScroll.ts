import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { BOTTOM_SLACK_PX, TOP_LOAD_PX } from './body/sizes.js';
import type { LogState } from './logReducer.js';

interface ScrollInput {
  state: LogState;
  loadingOlder: boolean;
  loadOlder: () => void;
  /** Rows still waiting for their echo: one more makes the log taller. */
  waitingCount: number;
}

/**
 * The scroll of the log: follows the newest entry only while the user is at the bottom, keeps the place when older entries are put in front (the page of older
 * entries is requested when the top is reached), and counts the entries that arrived while the user was reading higher up.
 */
export function useLogScroll({ state, loadingOlder, loadOlder, waitingCount }: ScrollInput) {
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const anchor = useRef<{ height: number; top: number; firstKey: string | undefined } | null>(null);
  const [seenMark, setSeenMark] = useState(0);

  const requestOlder = useCallback(() => {
    const element = scroller.current;
    if (element !== null) {
      anchor.current = { height: element.scrollHeight, top: element.scrollTop, firstKey: state.entries[0]?.key };
    }
    loadOlder();
  }, [loadOlder, state.entries]);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (element === null) {
      return;
    }
    const held = anchor.current;
    if (held !== null && state.entries[0]?.key !== held.firstKey) {
      element.scrollTop = element.scrollHeight - held.height + held.top;
      anchor.current = null;
    } else if (stick.current) {
      element.scrollTop = element.scrollHeight;
      setSeenMark(state.appended);
    }
    if (held !== null && !loadingOlder) {
      anchor.current = null;
    }
  }, [state.entries, state.appended, waitingCount, loadingOlder]);

  const onScroll = (): void => {
    const element = scroller.current;
    if (element === null) {
      return;
    }
    stick.current = element.scrollHeight - element.scrollTop - element.clientHeight <= BOTTOM_SLACK_PX;
    if (stick.current) {
      setSeenMark(state.appended);
    }
    if (element.scrollTop < TOP_LOAD_PX && state.olderCursor !== null && !loadingOlder) {
      requestOlder();
    }
  };

  const toBottom = (): void => {
    const element = scroller.current;
    if (element !== null) {
      stick.current = true;
      element.scrollTop = element.scrollHeight;
      setSeenMark(state.appended);
    }
  };

  return { scroller, onScroll, toBottom, requestOlder, unseen: Math.max(0, state.appended - seenMark) };
}
