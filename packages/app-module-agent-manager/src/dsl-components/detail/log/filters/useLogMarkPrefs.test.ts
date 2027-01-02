import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_MARK_PREFS, LOG_MARKS_STORAGE_KEY } from '#dsl-components/logic/log/logMarkPrefs.js';
import { useLogMarkPrefs } from './useLogMarkPrefs.js';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('useLogMarkPrefs', () => {
  it('starts at the defaults, with no problem', () => {
    const { result } = renderHook(() => useLogMarkPrefs());
    expect(result.current.prefs).toEqual(DEFAULT_MARK_PREFS);
    expect(result.current.problem).toBe('');
    expect(result.current.isDefault).toBe(true);
  });

  it('a change is saved and reaches the other users of the hook at once (the popup and the scrollbar)', () => {
    const popup = renderHook(() => useLogMarkPrefs());
    const strip = renderHook(() => useLogMarkPrefs());
    act(() => popup.result.current.change('reply', { show: true, color: 'green' }));
    expect(strip.result.current.prefs.reply).toEqual({ show: true, color: 'green' });
    expect(strip.result.current.isDefault).toBe(false);
    expect(JSON.parse(window.localStorage.getItem(LOG_MARKS_STORAGE_KEY)!).reply).toEqual({ show: true, color: 'green' });
  });

  it('a change of one field keeps the other field of the kind', () => {
    const { result } = renderHook(() => useLogMarkPrefs());
    act(() => result.current.change('user', { color: 'blue' }));
    expect(result.current.prefs.user).toEqual({ show: true, color: 'blue' });
  });

  it('follows another tab (storage event)', () => {
    const { result } = renderHook(() => useLogMarkPrefs());
    window.localStorage.setItem(LOG_MARKS_STORAGE_KEY, JSON.stringify({ compaction: { show: true, color: 'cyan' } }));
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: LOG_MARKS_STORAGE_KEY }));
    });
    expect(result.current.prefs.compaction).toEqual({ show: true, color: 'cyan' });
  });

  it('reset goes back to the defaults', () => {
    const { result } = renderHook(() => useLogMarkPrefs());
    act(() => result.current.change('error', { show: false }));
    act(() => result.current.reset());
    expect(result.current.prefs).toEqual(DEFAULT_MARK_PREFS);
  });

  it('invalid stored values are said (problem) and warned once on the console, never silent', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    window.localStorage.setItem(LOG_MARKS_STORAGE_KEY, JSON.stringify({ user: { show: true, color: 'magenta' } }));
    const { result } = renderHook(() => useLogMarkPrefs());
    expect(result.current.prefs.user).toEqual(DEFAULT_MARK_PREFS.user);
    expect(result.current.problem).toContain('user.color');
    expect(result.current.problem).toContain('Reset');
    expect(warn).toHaveBeenCalled();
  });

  it('a storage that refuses to save is said, the choice holds until reload', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const { result } = renderHook(() => useLogMarkPrefs());
    act(() => result.current.change('reply', { show: true }));
    expect(result.current.prefs.reply.show).toBe(true);
    expect(result.current.problem).toContain('could not be saved');
  });
});
