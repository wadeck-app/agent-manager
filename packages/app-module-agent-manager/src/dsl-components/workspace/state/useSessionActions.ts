import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { runAction } from '#dsl-components/data/http.js';
import type { FeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import type { SessionRowDto } from '#dsl-components/shared.js';
import type { GroupWrite, SendGroupRequest } from './useCustomGroups.js';
import type { OptimisticRows } from './useOptimisticRows.js';

/** How long a Done session stays open before it counts as seen (decision 45: opening it marks it seen). */
export const SEEN_AFTER_MS = 1500;

/** The write of a custom group change, through the page action of the same name. */
function runGroupWrite(feed: FeedActions, write: GroupWrite): Promise<unknown> {
  switch (write.action) {
    case 'moveToGroup':
      return feed.moveToGroup(write.payload);
    case 'createGroup':
      return feed.createGroup(write.payload);
    case 'updateGroup':
      return feed.updateGroup(write.payload);
    case 'deleteGroup':
      return feed.deleteGroup(write.payload);
    case 'reorderGroups':
      return feed.reorderGroups(write.payload);
  }
}

/**
 * The module-local actions on sessions (marks, pin, seen, custom groups), single and batch: each shows at once (optimistic patch), is one request (a page `$actions` handler
 * of `feed`, sent by the shell fetcher), and is reverted with a message when the request fails. `actionError` is that message (the page offers it as a notice).
 * The page runs ONE call per action at a time (a second one is refused: "the same action is still running"), so the writes of one action go one after the other, in the order
 * they were asked (pin of a whole selection, two drops in a row): none is refused, and none is lost.
 */
export function useSessionActions(optimistic: OptimisticRows, track: <T>(work: Promise<T>) => Promise<T>, feed: FeedActions) {
  const [actionError, setActionError] = useState('');
  // The tail of the writes of each action: the next one starts when the one before has ended (runAction never rejects).
  const queues = useRef(new Map<string, Promise<unknown>>());
  const inOrder = useCallback(<T,>(action: string, work: () => Promise<T>): Promise<T> => {
    const next = (queues.current.get(action) ?? Promise.resolve()).then(work);
    queues.current.set(action, next);
    return next;
  }, []);

  const act = useCallback(
    async (action: keyof FeedActions, run: () => Promise<unknown>, failure: string, onFail: () => void): Promise<void> => {
      const result = await track(inOrder(action, () => runAction<unknown>(run)));
      if (result.ok) {
        setActionError('');
      } else {
        onFail();
        setActionError(`${failure}: ${result.text}`);
      }
    },
    [track, inOrder],
  );

  // The requests of the custom groups (move, rename, reorder).
  const sendGroupRequest = useCallback<SendGroupRequest>(
    async (write, failure) => {
      const result = await track(inOrder(write.action, () => runAction<unknown>(() => runGroupWrite(feed, write))));
      if (result.ok) {
        // The banner is NOT cleared here: two drops in a row would hide the refusal of the first behind the success of the second. The user dismisses it.
        return { ok: true, value: result.value };
      }
      setActionError(`${failure}: ${result.text}`);
      return { ok: false };
    },
    [track, inOrder, feed],
  );

  const setMarks = useCallback(
    (sessionId: string, marks: { flag?: boolean; unread?: boolean }) => {
      optimistic.patch(sessionId, { kind: 'marks', ...marks });
      void act('markSession', () => feed.markSession({ sessionId, ...marks }), marks.flag === undefined ? 'Could not change the unread mark' : 'Could not change the flag', () => optimistic.revert(sessionId));
    },
    [act, optimistic, feed],
  );
  const marksApi = useMemo(() => ({ setMarks }), [setMarks]);

  const pin = useCallback(
    (session: SessionRowDto, pinned: boolean) => {
      optimistic.patch(session.sessionId, { kind: 'pin', pinned, pinOrder: optimistic.nextPinOrder() });
      void act('setSessionPin', () => feed.setSessionPin({ sessionId: session.sessionId, pinned }), pinned ? 'Could not pin the session' : 'Could not unpin the session', () => optimistic.revert(session.sessionId));
    },
    [act, optimistic, feed],
  );
  const markSeen = useCallback(
    (session: SessionRowDto) => {
      optimistic.patch(session.sessionId, { kind: 'seen' });
      void act('setSessionSeen', () => feed.setSessionSeen({ sessionId: session.sessionId }), 'Could not mark the session seen', () => optimistic.revert(session.sessionId));
    },
    [act, optimistic, feed],
  );

  // The batch actions: the same requests as the single ones, one per session (pin and seen are module-local markers, no PIN).
  const pinMany = useCallback(
    (batch: readonly SessionRowDto[], pinned: boolean) => {
      for (const session of batch) {
        pin(session, pinned);
      }
    },
    [pin],
  );
  const seenMany = useCallback(
    (batch: readonly SessionRowDto[]) => {
      for (const session of batch) {
        markSeen(session);
      }
    },
    [markSeen],
  );
  // The pin and seen actions of the "..." menu of a row (the same requests as the header and the batch).
  const rowActionsApi = useMemo(() => ({ pin, seen: markSeen }), [pin, markSeen]);

  return { actionError, setActionError, sendGroupRequest, setMarks, marksApi, pin, markSeen, pinMany, seenMany, rowActionsApi };
}

/** Opening a Done session marks it seen once it has stayed open a moment (not on every key press while moving through the list). */
export function useSeenWhenOpen(selected: SessionRowDto | undefined, markSeen: (session: SessionRowDto) => void): void {
  const seenKey = selected?.state === 'done' ? `${selected.sessionId}:${selected.statusUpdatedAt ?? ''}` : undefined;
  const latest = useRef({ selected, markSeen });
  latest.current = { selected, markSeen };
  useEffect(() => {
    if (seenKey === undefined) {
      return;
    }
    // `selected` and `markSeen` change on every poll; the key alone says "the same Done session is still open".
    const timer = setTimeout(() => {
      const { selected: open, markSeen: mark } = latest.current;
      if (open !== undefined) {
        mark(open);
      }
    }, SEEN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [seenKey]);
}
