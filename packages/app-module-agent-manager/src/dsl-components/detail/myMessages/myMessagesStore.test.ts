import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { publishMyMessages, resetMyMessages, useMyMessages } from './myMessagesStore.js';

afterEach(() => resetMyMessages());

describe('the published messages of a session', () => {
  it('says loading until the log published something, never an empty list', () => {
    const { result } = renderHook(() => useMyMessages('S1'));
    expect(result.current.phase).toBe('loading');
  });

  it('follows what the log publishes, by session id (case does not matter) and forgets it', () => {
    const { result } = renderHook(() => useMyMessages('ABC'));
    act(() => publishMyMessages('abc', { phase: 'error', message: 'unreadable', hint: 'retry' }));
    expect(result.current).toEqual({ phase: 'error', message: 'unreadable', hint: 'retry' });
    act(() => publishMyMessages('abc', undefined));
    expect(result.current.phase).toBe('loading');
  });

  it('does not mix two sessions', () => {
    const { result } = renderHook(() => useMyMessages('one'));
    act(() => publishMyMessages('two', { phase: 'error', message: 'x', hint: 'y' }));
    expect(result.current.phase).toBe('loading');
  });
});
