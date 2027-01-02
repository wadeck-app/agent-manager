import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LogEntry, LogResponse } from '../deps.js';
import { FeedHost } from '../permissions/renderWithFeed.js';
import type { PageActions } from '../permissions/GuardrailsFeedContext.js';
import { resetPending } from '../pending.js';
import { answer, assistantText } from '#commons/situations/logEntries.js';
import { LOCATE_PAGE_LIMIT, PAGE_LIMIT } from './body/sizes.js';
import { useLog } from './useLog.js';

/** The page around the hook, with the runners of the page `$actions` the test gives (`$ctx.readLog`, `$ctx.readLogAfter`, `$ctx.readLogBefore`). */
function pageOf(actions: PageActions) {
  return ({ children }: { children: ReactNode }) => <FeedHost actions={actions}>{children}</FeedHost>;
}

beforeEach(() => {
  resetPending();
});

describe('loadOlderUntil and the lock of the older pages', () => {
  it('an abort while it waits for a page loaded by the scroll returns cancelled and leaves that page its lock', async () => {
    let release: (page: LogResponse) => void = () => undefined;
    const gate = new Promise<LogResponse>((resolve) => (release = resolve));
    const readLog = vi.fn(async () => answer([{ ...assistantText('new', 'recent'), offset: 9000 }], { olderCursor: 'o1' }));
    const readLogBefore = vi.fn(() => gate);
    const { result } = renderHook(() => useLog('s1'), { wrapper: pageOf({ readLog, readLogBefore }) });
    await waitFor(() => expect(result.current.state.olderCursor).toBe('o1'));
    // The scroll starts a page: it owns the lock.
    act(() => result.current.loadOlder());
    await waitFor(() => expect(result.current.loadingOlder).toBe(true));
    expect(readLogBefore).toHaveBeenCalledWith({ sessionId: 's1', limit: PAGE_LIMIT, before: 'o1' });
    const controller = new AbortController();
    const onPage = vi.fn();
    let outcome: Awaited<ReturnType<typeof result.current.loadOlderUntil>> | undefined;
    const pending = result.current.loadOlderUntil(100, { signal: controller.signal, maxPages: 5, onPage }).then((value) => (outcome = value));
    controller.abort();
    await act(async () => {
      await pending;
    });
    expect(outcome).toEqual({ status: 'cancelled', pages: 0 });
    // The page of the scroll still runs: the aborted search did not clear its lock.
    expect(result.current.loadingOlder).toBe(true);
    expect(onPage).not.toHaveBeenCalled();
    await act(async () => release(answer([{ ...assistantText('mid', 'middle'), offset: 5000 }], { olderCursor: null })));
    await waitFor(() => expect(result.current.loadingOlder).toBe(false));
    // The entries of the page came once.
    expect(result.current.state.entries.filter((entry) => entry.key === 'mid').length).toBe(1);
  });

  it('with the whole transcript loaded and the target before the first held entry: start with 0 pages (the caller says the real situation)', async () => {
    const readLog = vi.fn(async () => answer([{ ...assistantText('new', 'recent'), offset: 9000 }], { olderCursor: null }));
    const { result } = renderHook(() => useLog('s2'), { wrapper: pageOf({ readLog }) });
    await waitFor(() => expect(result.current.state.entries.length).toBe(1));
    const outcome = await result.current.loadOlderUntil(100, { signal: new AbortController().signal, maxPages: 5, onPage: () => undefined });
    expect(outcome).toEqual({ status: 'start', pages: 0 });
  });

  it('with the whole transcript loaded and the target inside the held range: reached', async () => {
    const readLog = vi.fn(async () => answer([{ ...assistantText('a', 'first'), offset: 50 }, { ...assistantText('b', 'second'), offset: 9000 }], { olderCursor: null }));
    const { result } = renderHook(() => useLog('s3'), { wrapper: pageOf({ readLog }) });
    await waitFor(() => expect(result.current.state.entries.length).toBe(2));
    const outcome = await result.current.loadOlderUntil(100, { signal: new AbortController().signal, maxPages: 5, onPage: () => undefined });
    expect(outcome).toEqual({ status: 'reached', pages: 0 });
  });

  it('loads the older pages with the bigger limit through readLogBefore, one cursor at a time, and stops at the page that holds the target', async () => {
    const readLog = vi.fn(async () => answer([{ ...assistantText('new', 'recent'), offset: 9000 }], { olderCursor: 'o1' }));
    const readLogBefore = vi.fn(async ({ before }: { before: string }) =>
      before === 'o1' ? answer([{ ...assistantText('mid', 'middle'), offset: 5000 }], { olderCursor: 'o2' }) : answer([{ ...assistantText('old', 'oldest'), offset: 40 }], { olderCursor: null }),
    );
    const { result } = renderHook(() => useLog('s4'), { wrapper: pageOf({ readLog, readLogBefore }) });
    await waitFor(() => expect(result.current.state.olderCursor).toBe('o1'));
    const onPage = vi.fn();
    const outcome = await result.current.loadOlderUntil(100, { signal: new AbortController().signal, maxPages: 5, onPage });
    expect(outcome).toEqual({ status: 'reached', pages: 2 });
    expect(readLogBefore.mock.calls.map(([payload]) => payload)).toEqual([
      { sessionId: 's4', limit: LOCATE_PAGE_LIMIT, before: 'o1' },
      { sessionId: 's4', limit: LOCATE_PAGE_LIMIT, before: 'o2' },
    ]);
  });

  it('a page that cannot be read ends the search with the text of the failure, not as a cancel', async () => {
    const readLog = vi.fn(async () => answer([{ ...assistantText('new', 'recent'), offset: 9000 }], { olderCursor: 'o1' }));
    const readLogBefore = vi.fn(async () => {
      throw new Error('The transcript is locked. Close the other reader.');
    });
    const { result } = renderHook(() => useLog('s5'), { wrapper: pageOf({ readLog, readLogBefore }) });
    await waitFor(() => expect(result.current.state.olderCursor).toBe('o1'));
    const outcome = await result.current.loadOlderUntil(100, { signal: new AbortController().signal, maxPages: 5, onPage: () => undefined });
    expect(outcome).toEqual({ status: 'error', pages: 0, message: 'The transcript is locked. Close the other reader.', hint: 'Older entries could not be loaded; try again.' });
  });
});

describe('the first read and its failures', () => {
  it('says how to wire the page when the action is not passed (no page around the hook)', async () => {
    const { result } = renderHook(() => useLog('s6'));
    await waitFor(() => expect(result.current.problem).toBeDefined());
    expect(result.current.problem?.message).toMatch(/does not run \$actions\.readLog/);
    expect(result.current.problem?.source).toBe('poll');
  });

  it('reads the newest entries with the page limit', async () => {
    const readLog = vi.fn(async () => answer([{ ...assistantText('a', 'first'), offset: 0 }], { cursor: 'c1' }));
    const { result } = renderHook(() => useLog('s7'), { wrapper: pageOf({ readLog }) });
    await waitFor(() => expect(result.current.state.entries).toHaveLength(1));
    expect(readLog).toHaveBeenCalledWith({ sessionId: 's7', limit: PAGE_LIMIT });
  });

  it('shows the text of a refusal of the route as the problem, with the hint to use Retry', async () => {
    const readLog = vi.fn(async () => {
      throw new Error('The log of this session is refused. Check the session id.');
    });
    const { result } = renderHook(() => useLog('s8'), { wrapper: pageOf({ readLog }) });
    await waitFor(() => expect(result.current.problem).toBeDefined());
    expect(result.current.problem).toMatchObject({ message: 'The log of this session is refused. Check the session id.', source: 'poll' });
  });

  it('drops the answer of a session that was left (another session id starts from scratch)', async () => {
    let releaseFirst: (page: LogResponse) => void = () => undefined;
    const readLog = vi.fn(({ sessionId }: { sessionId: string }) => (sessionId === 'old' ? new Promise<LogResponse>((resolve) => (releaseFirst = resolve)) : Promise.resolve(answer([{ ...assistantText('n', 'new one'), offset: 1 }]))));
    const { result, rerender } = renderHook(({ id }) => useLog(id), { initialProps: { id: 'old' }, wrapper: pageOf({ readLog }) });
    rerender({ id: 'fresh' });
    await waitFor(() => expect(result.current.state.entries.map((entry) => entry.key)).toEqual(['n']));
    await act(async () => releaseFirst(answer([{ ...assistantText('o', 'old one'), offset: 0 }])));
    expect(result.current.state.entries.map((entry) => entry.key)).toEqual(['n']);
  });
});

describe('live polling: entries appended while the page is open', () => {
  let written: LogEntry[];
  let requests: string[];
  let actions: PageActions;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    written = [{ ...assistantText('a0', 'first'), offset: 0 }];
    requests = [];
    // A tiny server: the cursor is how many entries it has sent; `readLogAfter` returns the rest.
    actions = {
      readLog: async () => {
        requests.push('readLog');
        return answer(written, { cursor: String(written.length) });
      },
      readLogAfter: async ({ after }) => {
        requests.push(`readLogAfter ${after}`);
        return answer(written.slice(Number(after)), { cursor: String(written.length) });
      },
    };
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(document, 'hidden');
  });

  const oversize = { key: '1000.0', offset: 1000, kind: 'oversize', bytes: 1_300_000, limit: 1_048_576 } as LogEntry;

  it('shows the answer that arrives after a delivered message and a very large line, within one poll, asking with the cursor it was given', async () => {
    const { result } = renderHook(() => useLog('s-live'), { wrapper: pageOf(actions) });
    await waitFor(() => expect(result.current.state.entries).toHaveLength(1));
    // The message is delivered (a peer entry), a huge line follows (the viewer gets a marker for it), then the answer.
    written.push({ ...assistantText('w', 'delivered'), offset: 100 }, oversize, { ...assistantText('answer', 'Salut ! the answer'), offset: 2_000_000 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });
    expect(result.current.state.entries.map((entry) => entry.key)).toEqual(['a0', 'w', '1000.0', 'answer']);
    expect(result.current.state.appended).toBe(3);
    expect(requests).toEqual(['readLog', 'readLogAfter 1']);
  });

  it('a hidden tab does not poll, and refreshes at once when it shows again', async () => {
    const { result } = renderHook(() => useLog('s-hidden'), { wrapper: pageOf(actions) });
    await waitFor(() => expect(result.current.state.entries).toHaveLength(1));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    const before = requests.length;
    written.push({ ...assistantText('late', 'while hidden'), offset: 100 });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    expect(requests.length).toBe(before);
    expect(result.current.state.entries).toHaveLength(1);
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(result.current.state.entries.map((entry) => entry.key)).toEqual(['a0', 'late']);
  });
});
