import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { PageActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { FeedHost } from '../detail/permissions/renderWithFeed.js';
import { answer, subagent } from '@/commons/situations/logEntries.js';
import { useSubagents } from './useSubagents.js';

function pageOf(actions: PageActions) {
  return ({ children }: { children: ReactNode }) => <FeedHost actions={actions}>{children}</FeedHost>;
}

describe('useSubagents (readLog with limit 1)', () => {
  it('asks nothing until enabled, then reads the log of the session with one entry and keeps the tree', async () => {
    const readLog = vi.fn(async () => answer([], { subagents: [subagent()], subagentsNote: 'a note' }));
    const { result, rerender } = renderHook(({ enabled }) => useSubagents('s1', enabled), { initialProps: { enabled: false }, wrapper: pageOf({ readLog }) });
    expect(readLog).not.toHaveBeenCalled();
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', subagents: [subagent()], note: 'a note' }));
    expect(readLog).toHaveBeenCalledWith({ sessionId: 's1', limit: 1 });
  });

  it('says the text of a failure answered as data ("message. hint")', async () => {
    const readLog = vi.fn(async () => ({ ok: false, error: { code: 'transcript-unreadable', message: 'The transcript is unreadable', hint: 'Check the folder' } }));
    const { result } = renderHook(() => useSubagents('s1', true), { wrapper: pageOf({ readLog }) });
    await waitFor(() => expect(result.current.state).toEqual({ status: 'failed', text: 'The transcript is unreadable. Check the folder' }));
  });

  it('says the text of a refusal of the route, and Retry settles with the new answer', async () => {
    const readLog = vi.fn().mockRejectedValueOnce(new Error('The session registry cannot be read. Check ~/.claude.')).mockResolvedValueOnce(answer([], { subagents: [] }));
    const { result } = renderHook(() => useSubagents('s1', true), { wrapper: pageOf({ readLog }) });
    await waitFor(() => expect(result.current.state).toEqual({ status: 'failed', text: 'The session registry cannot be read. Check ~/.claude.' }));
    // The retry is started inside `act` (its effect must run), its answer awaited outside it.
    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.retry();
    });
    let settled: unknown;
    await act(async () => {
      settled = await pending;
    });
    expect(settled).toEqual({ ok: true });
    expect(result.current.state.status).toBe('ready');
  });

  it('drops the answer of the session that was left', async () => {
    let releaseOld: (value: unknown) => void = () => undefined;
    const readLog = vi.fn(({ sessionId }: { sessionId: string }) => (sessionId === 'old' ? new Promise((resolve) => (releaseOld = resolve)) : Promise.resolve(answer([], { subagents: [subagent({ agentId: 'new-one' })] }))));
    const { result, rerender } = renderHook(({ id }) => useSubagents(id, true), { initialProps: { id: 'old' }, wrapper: pageOf({ readLog }) });
    rerender({ id: 'fresh' });
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    await act(async () => releaseOld(answer([], { subagents: [subagent({ agentId: 'old-one' })] })));
    expect(result.current.state).toMatchObject({ status: 'ready', subagents: [{ agentId: 'new-one' }] });
  });

  it('says how to wire the page when the action is not passed (no page around the hook)', async () => {
    const { result } = renderHook(() => useSubagents('s1', true));
    await waitFor(() => expect(result.current.state.status).toBe('failed'));
    expect(result.current.state).toMatchObject({ text: expect.stringMatching(/does not run \$actions\.readLog/) });
  });
});
