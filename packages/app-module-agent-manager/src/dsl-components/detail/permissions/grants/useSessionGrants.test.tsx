import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { row } from '#dsl-components/detail/deps.js';
import type { SessionGrantsDto } from '#dsl-components/detail/deps.js';
import { overview } from '#commons/situations/permissions.js';
import { GuardrailsFeedProvider, type GrantsSourceValue } from '../GuardrailsFeedContext.js';
import { useSessionGrants } from './useSessionGrants.js';

const SID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const session = row({ sessionId: SID, cwd: '/w/shop' });
const answer = (over: Partial<SessionGrantsDto> = {}): SessionGrantsDto => ({ ok: true, code: '', sessionId: SID, cwd: '/w/shop', cwdNote: '', grants: [], errorText: '', ...over });

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }) as unknown as Response),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function wrapperOf(guardrails: Parameters<typeof GuardrailsFeedProvider>[0]['guardrails'], onRefresh: (source?: string) => Promise<void>, grants: GrantsSourceValue | undefined = undefined) {
  return ({ children }: { children: ReactNode }) => (
    <GuardrailsFeedProvider guardrails={guardrails} grants={grants} rules={undefined} backgroundTasks={undefined} models={undefined} owned={undefined} onRefresh={onRefresh}>
      {children}
    </GuardrailsFeedProvider>
  );
}

const cliOf = (grants: GrantsSourceValue | undefined, shown = session) => renderHook(() => useSessionGrants(shown), { wrapper: wrapperOf(overview([]), vi.fn(async () => undefined), grants) }).result.current.cli;

describe('useSessionGrants', () => {
  it('throws with an actionable message without the GuardrailsFeedProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useSessionGrants(session))).toThrow(/GuardrailsFeedProvider/);
  });

  it('reads the overview, error and loading from the page source and never requests anything itself', async () => {
    const data = overview([]);
    const { result } = renderHook(() => useSessionGrants(session), { wrapper: wrapperOf(data, vi.fn(async () => undefined), answer()) });
    await act(async () => undefined);
    expect(result.current.overview).toBe(data);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe('');
    expect(fetch).not.toHaveBeenCalled();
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
    expect(result.current.error).toMatch(/overview of the guardrails came back in a shape/);
  });

  it('reload re-runs the guardrails and the grants sources, and requests nothing', async () => {
    const onRefresh = vi.fn(async () => undefined);
    const { result } = renderHook(() => useSessionGrants(session), { wrapper: wrapperOf(overview([]), onRefresh, answer()) });
    await act(async () => result.current.reload());
    expect(onRefresh.mock.calls).toEqual([['guardrails'], ['grants']]);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('useSessionGrants: the cli state of the grants source', () => {
  it('is loading while the source has not answered (or is skipped: no session in the URL)', () => {
    expect(cliOf(undefined)).toEqual({ kind: 'loading' });
  });

  it('is ok with the answer of this session, whatever the case of the id', () => {
    const data = answer({ sessionId: SID.toUpperCase() });
    expect(cliOf(data)).toEqual({ kind: 'ok', data });
  });

  it('is loading while the answer on hand belongs to another session (the selection just changed)', () => {
    expect(cliOf(answer({ sessionId: OTHER, grants: [] }))).toEqual({ kind: 'loading' });
  });

  it('not-installed is missing, any other code is an error with the folder, both unchanged', () => {
    expect(cliOf(answer({ ok: false, code: 'not-installed', errorText: 'Install the plugin.' }))).toEqual({ kind: 'missing', text: 'Install the plugin.' });
    expect(cliOf(answer({ ok: false, code: 'timeout', errorText: 'Too slow.', cwd: '/w/x', cwdNote: 'note' }))).toEqual({ kind: 'error', text: 'Too slow.', cwd: '/w/x', cwdNote: 'note' });
  });

  it('a failure served as data (no session id) is an error with its text, never an empty list', () => {
    expect(cliOf({ ok: false, errorText: 'No session x in the registry. Wait.' })).toEqual({ kind: 'error', text: 'No session x in the registry. Wait.', cwd: '', cwdNote: '' });
  });

  it('an answer of another shape is said, never read as no bypass', () => {
    const odd = { ok: true, sessionId: SID } as unknown as GrantsSourceValue;
    const state = cliOf(odd);
    expect(state.kind).toBe('error');
    expect(state.kind === 'error' ? state.text : '').toMatch(/list of bypasses of this session came back in a shape/);
  });
});
