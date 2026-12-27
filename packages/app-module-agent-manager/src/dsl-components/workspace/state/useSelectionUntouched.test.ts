import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSelectionUntouched } from './useSelectionUntouched.js';

describe('useSelectionUntouched', () => {
  it('is true while the selection is the one the page opened on, false for good once it changed', () => {
    const view = renderHook(({ id }: { id: string | undefined }) => useSelectionUntouched(id), { initialProps: { id: 'a' as string | undefined } });
    expect(view.result.current).toBe(true);
    view.rerender({ id: 'b' });
    expect(view.result.current).toBe(false);
    // Coming back to the first one does not make an older answer fresh again.
    view.rerender({ id: 'a' });
    expect(view.result.current).toBe(false);
  });

  it('is true on a page opened with no selection until one is made', () => {
    const view = renderHook(({ id }: { id: string | undefined }) => useSelectionUntouched(id), { initialProps: { id: undefined as string | undefined } });
    expect(view.result.current).toBe(true);
    view.rerender({ id: 'a' });
    expect(view.result.current).toBe(false);
  });
});
