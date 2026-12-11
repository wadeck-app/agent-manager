import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { requestJson } from '../data/http.js';
import type { SessionRowDto } from '../shared.js';
import type { SendGroupRequest } from './useCustomGroups.js';
import type { OptimisticRows } from './useOptimisticRows.js';

/** How long a Done session stays open before it counts as seen (decision 45: opening it marks it seen). */
export const SEEN_AFTER_MS = 1500;

/**
 * The module-local actions on sessions (marks, pin, seen), single and batch: each shows at once (optimistic patch), is one request, and is reverted with a message
 * when the request fails. `actionError` is that message (the page offers it as a notice).
 */
export function useSessionActions(optimistic: OptimisticRows, track: <T>(work: Promise<T>) => Promise<T>) {
  const [actionError, setActionError] = useState('');

  const act = useCallback(
    async (path: string, body: unknown, failure: string, onFail: () => void): Promise<void> => {
      const result = await track(requestJson(path, { method: 'POST', body }));
      if (result.ok) {
        setActionError('');
      } else {
        onFail();
        setActionError(`${failure}: ${result.text}`);
      }
    },
    [track],
  );

  // The requests of the custom groups (move, rename, reorder).
  const sendGroupRequest = useCallback<SendGroupRequest>(
    async (path, body, failure) => {
      const result = await track(requestJson<unknown>(path, { method: 'POST', body }));
      if (result.ok) {
        // The banner is NOT cleared here: two drops in a row would hide the refusal of the first behind the success of the second. The user dismisses it.
        return { ok: true, value: result.value };
      }
      setActionError(`${failure}: ${result.text}`);
      return { ok: false };
    },
    [track],
  );

  const setMarks = useCallback(
    (sessionId: string, marks: { flag?: boolean; unread?: boolean }) => {
      optimistic.patch(sessionId, { kind: 'marks', ...marks });
      void act(`/sessions/${sessionId}/marks`, marks, marks.flag === undefined ? 'Could not change the unread mark' : 'Could not change the flag', () => optimistic.revert(sessionId));
    },
    [act, optimistic],
  );
  const marksApi = useMemo(() => ({ setMarks }), [setMarks]);

  const pin = useCallback(
    (session: SessionRowDto, pinned: boolean) => {
      optimistic.patch(session.sessionId, { kind: 'pin', pinned, pinOrder: optimistic.nextPinOrder() });
      void act(`/sessions/${session.sessionId}/pin`, { pinned }, pinned ? 'Could not pin the session' : 'Could not unpin the session', () => optimistic.revert(session.sessionId));
    },
    [act, optimistic],
  );
  const markSeen = useCallback(
    (session: SessionRowDto) => {
      optimistic.patch(session.sessionId, { kind: 'seen' });
      void act(`/sessions/${session.sessionId}/seen`, undefined, 'Could not mark the session seen', () => optimistic.revert(session.sessionId));
    },
    [act, optimistic],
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
