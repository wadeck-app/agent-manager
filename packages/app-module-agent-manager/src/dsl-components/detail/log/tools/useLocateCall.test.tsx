import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { LocateOk } from '#dsl-components/detail/deps.js';
import { FeedHost } from '#dsl-components/detail/permissions/renderWithFeed.js';
import type { PageActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { subagent, toolCall } from '#commons/situations/logEntries.js';
import { flattenSubagents } from '../subagents/subagentModel.js';
import { useLocateCall } from './useLocateCall.js';

function pageOf(actions: PageActions) {
  return ({ children }: { children: ReactNode }) => <FeedHost actions={actions}>{children}</FeedHost>;
}

const items = flattenSubagents([subagent({ agentId: 'ag1', toolUseId: 'toolu_1', description: 'explorer' })]);
const located = (patch: Partial<LocateOk>): LocateOk => ({ ok: true, sessionId: 's1', toolUseId: 'toolu_1', found: true, offset: 40, transcriptBytes: 900, ...patch });
const noOlder = vi.fn();

function locator(actions: PageActions, entries = [toolCall('other')]) {
  return renderHook(() => useLocateCall({ sessionId: 's1', entries, items, loadOlderUntil: noOlder }), { wrapper: pageOf(actions) });
}

describe('useLocateCall (locateCall)', () => {
  it('shows the call at once when the entries already hold it (nothing is asked)', async () => {
    const locateCall = vi.fn(async () => located({ offset: 40 }));
    const { result } = locator({ locateCall }, [{ ...toolCall('toolu_1'), offset: 40 }]);
    act(() => result.current.select('ag1'));
    // The call is loaded: nothing is asked.
    expect(result.current.phase).toBe('found');
    expect(locateCall).not.toHaveBeenCalled();
  });

  it('a call that is further back: asks locateCall with the payload, then loads older pages until it is held', async () => {
    const locateCall = vi.fn(async () => located({ offset: 40 }));
    const loadOlderUntil = vi.fn(async () => ({ status: 'reached' as const, pages: 1 }));
    const { result } = renderHook(() => useLocateCall({ sessionId: 's1', entries: [{ ...toolCall('x'), offset: 500 }], items, loadOlderUntil }), { wrapper: pageOf({ locateCall }) });
    act(() => result.current.select('ag1'));
    // The stub loads nothing into the entries, so the check after the older pages says the log shows no such call.
    await waitFor(() => expect(result.current.state).toMatchObject({ phase: 'missing', reason: 'unseen' }));
    expect(locateCall).toHaveBeenCalledWith({ sessionId: 's1', toolUseId: 'toolu_1' });
    expect(loadOlderUntil).toHaveBeenCalledWith(40, expect.objectContaining({ maxPages: expect.any(Number) }));
  });

  it('a call that the transcript does not hold says why (missing, not in the transcript)', async () => {
    const locateCall = vi.fn(async () => located({ found: false }));
    const { result } = locator({ locateCall });
    act(() => result.current.select('ag1'));
    await waitFor(() => expect(result.current.state).toMatchObject({ phase: 'missing', reason: 'not-in-transcript' }));
  });

  it('a failure answered as data keeps its message and hint', async () => {
    const locateCall = vi.fn(async () => ({ ok: false, error: { code: 'transcript-unreadable', message: 'The transcript is unreadable', hint: 'Check the folder' } }));
    const { result } = locator({ locateCall });
    act(() => result.current.select('ag1'));
    await waitFor(() => expect(result.current.state).toMatchObject({ phase: 'error', message: 'The transcript is unreadable', hint: 'Check the folder' }));
  });

  it('a refusal of the route is the error text, with the hint to try again', async () => {
    const locateCall = vi.fn(async () => {
      throw new Error("'toolUseId' must be a tool_use id. Pass the toolUseId of a sub-agent of the log answer.");
    });
    const { result } = locator({ locateCall });
    act(() => result.current.select('ag1'));
    await waitFor(() => expect(result.current.state).toMatchObject({ phase: 'error', message: "'toolUseId' must be a tool_use id. Pass the toolUseId of a sub-agent of the log answer.", hint: 'Looking for the call failed; try again.' }));
  });

  it('a newer click drops the answer of the older search (latest wins)', async () => {
    let releaseFirst: (value: LocateOk) => void = () => undefined;
    const two = flattenSubagents([subagent({ agentId: 'ag1', toolUseId: 'toolu_1' }), subagent({ agentId: 'ag2', toolUseId: 'toolu_2' })]);
    const locateCall = vi.fn(({ toolUseId }: { toolUseId: string }) => (toolUseId === 'toolu_1' ? new Promise<LocateOk>((resolve) => (releaseFirst = resolve)) : Promise.resolve(located({ toolUseId, found: false }))));
    const { result } = renderHook(() => useLocateCall({ sessionId: 's1', entries: [], items: two, loadOlderUntil: noOlder }), { wrapper: pageOf({ locateCall }) });
    act(() => result.current.select('ag1'));
    act(() => result.current.select('ag2'));
    await waitFor(() => expect(result.current.state).toMatchObject({ phase: 'missing', agentId: 'ag2' }));
    await act(async () => releaseFirst(located({ found: false })));
    expect(result.current.state).toMatchObject({ phase: 'missing', agentId: 'ag2' });
  });

  it('a cancel is seen when the read answers: the search ends as cancelled, never found', async () => {
    let release: (value: LocateOk) => void = () => undefined;
    const locateCall = vi.fn(() => new Promise<LocateOk>((resolve) => (release = resolve)));
    const { result } = locator({ locateCall });
    act(() => result.current.select('ag1'));
    act(() => result.current.cancel());
    await act(async () => release(located({ offset: 40 })));
    expect(result.current.state).toMatchObject({ phase: 'missing', reason: 'cancelled', canSearchAgain: true });
  });

  it('says how to wire the page when the action is not passed', async () => {
    const { result } = renderHook(() => useLocateCall({ sessionId: 's1', entries: [], items, loadOlderUntil: noOlder }));
    act(() => result.current.select('ag1'));
    await waitFor(() => expect(result.current.state).toMatchObject({ phase: 'error', message: expect.stringMatching(/does not run \$actions\.locateCall/) }));
  });
});
