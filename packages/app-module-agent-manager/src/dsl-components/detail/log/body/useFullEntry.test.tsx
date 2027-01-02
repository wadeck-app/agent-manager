import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import type { EntryOk } from '#dsl-components/shared.js';
import { FeedHost } from '#dsl-components/detail/permissions/renderWithFeed.js';
import type { PageActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { assistantText, toolCall } from '#commons/situations/logEntries.js';
import { LogSessionContext } from '../LogSessionContext.js';
import { useFullEntry } from './useFullEntry.js';

function pageOf(actions: PageActions, sessionId: string | null = 's1') {
  return ({ children }: { children: ReactNode }) => (
    <FeedHost actions={actions}>
      <LogSessionContext.Provider value={sessionId ?? undefined}>{children}</LogSessionContext.Provider>
    </FeedHost>
  );
}

const limits = { textChars: 20_000, inputChars: 8192, resultChars: 100_000 };
const whole = (entry: LogEntry): EntryOk => ({ ok: true, sessionId: 's1', entry, limits });

describe('useFullEntry (readLogEntry, readLogEntryResult)', () => {
  it('reads an entry with its key and offset, shows it, folds back on the second click and does not read it twice', async () => {
    const full = { ...assistantText('7.0', 'the whole text'), offset: 7 };
    const readLogEntry = vi.fn(async () => whole(full));
    const { result } = renderHook(() => useFullEntry({ ...assistantText('7.0', 'preview'), offset: 7 }), { wrapper: pageOf({ readLogEntry }) });
    act(() => result.current.toggle());
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.shown).toBe(true));
    expect(result.current.full).toEqual(full);
    expect(readLogEntry).toHaveBeenCalledWith({ sessionId: 's1', key: '7.0', offset: 7 });
    act(() => result.current.toggle());
    expect(result.current.shown).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.shown).toBe(true);
    expect(readLogEntry).toHaveBeenCalledTimes(1);
  });

  it('a tool call whose result is in another line asks readLogEntryResult with that offset', async () => {
    const call = { ...toolCall('abc'), offset: 10, resultOffset: 20 };
    const readLogEntry = vi.fn();
    const readLogEntryResult = vi.fn(async () => whole(call));
    const { result } = renderHook(() => useFullEntry(call), { wrapper: pageOf({ readLogEntry, readLogEntryResult }) });
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.shown).toBe(true));
    expect(readLogEntryResult).toHaveBeenCalledWith({ sessionId: 's1', key: 'call:abc', offset: 10, resultOffset: 20 });
    expect(readLogEntry).not.toHaveBeenCalled();
  });

  it('a failure of the route is the error (message and hint), and the next click asks again', async () => {
    const readLogEntry = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, error: { code: 'entry-not-found', message: 'The line holds no entry', hint: 'Reload the log.' } })
      .mockRejectedValueOnce(new Error('The server refused the request. Retry later.'))
      .mockResolvedValueOnce(whole(assistantText('1.0', 'full')));
    const { result } = renderHook(() => useFullEntry(assistantText('1.0', 'preview')), { wrapper: pageOf({ readLogEntry }) });
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.error).toBe('The line holds no entry. Reload the log.'));
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.error).toBe('The server refused the request. Retry later.'));
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.shown).toBe(true));
    expect(result.current.error).toBeUndefined();
    expect(readLogEntry).toHaveBeenCalledTimes(3);
  });

  it('without a session in the view it says so and asks nothing', () => {
    const readLogEntry = vi.fn();
    const { result } = renderHook(() => useFullEntry(assistantText('1.0', 'preview')), { wrapper: pageOf({ readLogEntry }, null) });
    act(() => result.current.toggle());
    expect(result.current.error).toMatch(/does not know which session/);
    expect(readLogEntry).not.toHaveBeenCalled();
  });

  it('says how to wire the page when the action is not passed', async () => {
    const { result } = renderHook(() => useFullEntry(assistantText('1.0', 'preview')), { wrapper: ({ children }) => <LogSessionContext.Provider value="s1">{children}</LogSessionContext.Provider> });
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.error).toMatch(/does not run \$actions\.readLogEntry/));
  });
});
