import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { row } from '../deps.js';
import { overview } from '@/dsl-components/logic/permissionsFixtures.js';
import { GuardrailsFeedProvider } from './GuardrailsFeedContext.js';
import { useSessionGrants } from './useSessionGrants.js';

const SID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const session = row({ sessionId: SID, cwd: '/w/shop' });

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, sessionId: SID, cwd: '', cwdNote: '', grants: [] }) }) as unknown as Response),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function wrapperOf(guardrails: Parameters<typeof GuardrailsFeedProvider>[0]['guardrails'], onRefresh: (source?: string) => Promise<void>) {
  return ({ children }: { children: ReactNode }) => (
    <GuardrailsFeedProvider guardrails={guardrails} onRefresh={onRefresh}>
      {children}
    </GuardrailsFeedProvider>
  );
}

describe('useSessionGrants', () => {
  it('throws with an actionable message without the GuardrailsFeedProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useSessionGrants(session))).toThrow(/GuardrailsFeedProvider/);
  });

  it('reads the overview, error and loading from the page source and never requests the overview itself', async () => {
    const data = overview([]);
    const { result } = renderHook(() => useSessionGrants(session), { wrapper: wrapperOf(data, vi.fn(async () => undefined)) });
    await act(async () => undefined);
    expect(result.current.overview).toBe(data);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe('');
    const urls = vi.mocked(fetch).mock.calls.map((call) => String(call[0]));
    expect(urls.some((url) => url.includes('/guardrails/overview'))).toBe(false);
  });

  it('is loading before the first answer and says a failed answer', () => {
    const loading = renderHook(() => useSessionGrants(session), { wrapper: wrapperOf(undefined, vi.fn(async () => undefined)) });
    expect(loading.result.current.loading).toBe(true);
    const failed = renderHook(() => useSessionGrants(session), { wrapper: wrapperOf({ ok: false, errorText: 'Cannot read. Fix it.' }, vi.fn(async () => undefined)) });
    expect(failed.result.current.error).toBe('Cannot read. Fix it.');
    expect(failed.result.current.overview).toBeUndefined();
  });

  it('says an answer of another shape instead of reading it as no bypass', () => {
    const odd = { ok: true, generatedAt: 'now' } as unknown as ReturnType<typeof overview>;
    const { result } = renderHook(() => useSessionGrants(session), { wrapper: wrapperOf(odd, vi.fn(async () => undefined)) });
    expect(result.current.overview).toBeUndefined();
    expect(result.current.error).toMatch(/no grants and sessions lists/);
  });

  it('reload asks the page to re-run the guardrails source and re-requests the CLI grants', async () => {
    const onRefresh = vi.fn(async () => undefined);
    const { result } = renderHook(() => useSessionGrants(session), { wrapper: wrapperOf(overview([]), onRefresh) });
    await act(async () => undefined);
    const before = vi.mocked(fetch).mock.calls.length;
    await act(async () => result.current.reload());
    expect(onRefresh).toHaveBeenCalledWith('guardrails');
    expect(vi.mocked(fetch).mock.calls.length).toBe(before + 1);
  });
});
