import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { wireActions, type FeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { row } from '#commons/situations/sessions.js';
import type { OptimisticRows } from './useOptimisticRows.js';
import { useSessionActions } from './useSessionActions.js';

const optimistic: OptimisticRows = { rows: [], patch: vi.fn(), revert: vi.fn(), nextPinOrder: () => 1 } as unknown as OptimisticRows;
const track = <T,>(work: Promise<T>): Promise<T> => work;

/** A runner as the page runs it: ONE call at a time, a second call while the first runs resolves `undefined`. */
function oneAtATime(log: string[], release: () => Promise<void>) {
  let running = false;
  return async (payload: { sessionId: string }): Promise<unknown> => {
    if (running) {
      return undefined;
    }
    running = true;
    log.push(`start ${payload.sessionId}`);
    await release();
    log.push(`end ${payload.sessionId}`);
    running = false;
    return { ok: true };
  };
}

describe('useSessionActions, the page runs one call per action at a time', () => {
  it('sends the pin of a whole selection one after the other, in order, none refused', async () => {
    const log: string[] = [];
    const feed = wireActions({ setSessionPin: oneAtATime(log, () => new Promise((resolve) => setTimeout(resolve, 5))) });
    const { result } = renderHook(() => useSessionActions(optimistic, track, feed));
    const rows = [row({ folder: 'a' }), row({ folder: 'b' }), row({ folder: 'c' })];
    act(() => result.current.pinMany(rows, true));
    await waitFor(() => expect(log).toHaveLength(6));
    expect(log).toEqual(rows.flatMap((r) => [`start ${r.sessionId}`, `end ${r.sessionId}`]));
    expect(result.current.actionError).toBe('');
  });

  it('says which declaration is missing when the page does not wire the action', async () => {
    const feed: FeedActions = wireActions({});
    const { result } = renderHook(() => useSessionActions(optimistic, track, feed));
    act(() => result.current.pin(row(), true));
    await waitFor(() => expect(result.current.actionError).toMatch(/Could not pin the session: .*setSessionPin/));
    expect(optimistic.revert).toHaveBeenCalled();
  });
});
