import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { GuardrailsFeedProvider, type OwnedSourceValue } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { ownedDto } from '#commons/situations/sessions.js';
import { overview } from '#commons/situations/permissions.js';
import { useOwnedSession } from './useOwnedSession.js';

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const listOf = (...ids: string[]): OwnedSourceValue => ({ ok: true, generatedAt: 'now', daemon: {} as never, sessions: ids.map((id) => ownedDto({ id })) });

interface Props { id: string; owned: OwnedSourceValue | undefined; enabled?: boolean; ownedState?: string }

function setup(initial: Props) {
  const onRefresh = vi.fn(async () => undefined);
  // What the page source holds now: the wrapper reads it at each render.
  const current = { owned: initial.owned };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <GuardrailsFeedProvider guardrails={overview([])} grants={undefined} rules={undefined} backgroundTasks={undefined} models={undefined} owned={current.owned} onRefresh={onRefresh}>
      {children}
    </GuardrailsFeedProvider>
  );
  const view = renderHook((props: Props) => useOwnedSession(props.id, props.ownedState ?? 'live', props.enabled ?? true), {
    initialProps: initial,
    wrapper,
  });
  return { onRefresh, view, update: (next: Props) => { current.owned = next.owned; view.rerender(next); } };
}

describe('useOwnedSession (page source owned)', () => {
  it('does not ask on mount while the page source has not answered yet (its own load is the answer), then asks when the owned state changes and on refresh(); not when disabled', () => {
    const { onRefresh, view, update } = setup({ id: A, owned: undefined });
    expect(onRefresh).not.toHaveBeenCalled();
    update({ id: A, owned: undefined, ownedState: 'interrupted' });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onRefresh).toHaveBeenLastCalledWith('owned');
    view.result.current.refresh();
    view.rerender({ id: A, owned: undefined, ownedState: 'interrupted' });
    expect(onRefresh).toHaveBeenCalledTimes(2);
    const off = setup({ id: A, owned: undefined, enabled: false });
    expect(off.onRefresh).not.toHaveBeenCalled();
  });

  it('asks on mount when the page source already holds an answer (read before this session was selected)', () => {
    const { onRefresh } = setup({ id: A, owned: listOf(A) });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onRefresh).toHaveBeenLastCalledWith('owned');
  });

  it('asks when the selection changes', () => {
    const { onRefresh, update } = setup({ id: A, owned: undefined });
    update({ id: B, owned: undefined });
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('never speaks for a session with the answer that was on hand when it was selected, only with a newer one', () => {
    const before = listOf(A, B);
    const { view, update } = setup({ id: A, owned: before });
    expect(view.result.current.dto).toBeUndefined();
    const after = listOf(A, B);
    update({ id: A, owned: after });
    expect(view.result.current.dto?.id).toBe(A);
    update({ id: B, owned: after });
    // The answer on hand was read before B was selected.
    expect(view.result.current.dto).toBeUndefined();
    update({ id: B, owned: listOf(A, B) });
    expect(view.result.current.dto?.id).toBe(B);
  });

  it('says the session is unknown when the list lacks it, and keeps the last record of the session next to a failed read', () => {
    const { view, update } = setup({ id: A, owned: undefined });
    update({ id: A, owned: listOf(A) });
    const dto = view.result.current.dto;
    expect(dto?.id).toBe(A);
    update({ id: A, owned: { ok: false, errorText: 'The daemon is not running. Start it.' } });
    expect(view.result.current).toMatchObject({ dto, error: 'The daemon is not running. Start it.' });
    update({ id: A, owned: listOf(B) });
    expect(view.result.current.dto).toBeDefined();
    expect(view.result.current.error).toMatch(/does not know the session/);
  });

  it('throws without a feed provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useOwnedSession(A, 'live', true))).toThrow(/No GuardrailsFeedProvider/);
    vi.restoreAllMocks();
  });
});
