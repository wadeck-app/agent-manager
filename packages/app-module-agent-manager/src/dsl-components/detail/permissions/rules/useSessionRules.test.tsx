import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { SessionRulesDto } from '#dsl-components/detail/deps.js';
import { overview } from '#commons/situations/permissions.js';
import { GuardrailsFeedProvider, type RulesSourceValue } from '../GuardrailsFeedContext.js';
import { useSessionRules } from './useSessionRules.js';

const SID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const answer = (over: Partial<SessionRulesDto> = {}): SessionRulesDto => ({ ok: true, code: '', sessionId: SID, cwd: '/w/shop', cwdNote: '', configPath: '', configPresent: false, configError: '', categories: [], errorText: '', ...over });

function stateOf(rules: RulesSourceValue | undefined) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <GuardrailsFeedProvider guardrails={overview([])} grants={undefined} rules={rules} backgroundTasks={undefined} models={undefined} owned={undefined} onRefresh={vi.fn(async () => undefined)}>
      {children}
    </GuardrailsFeedProvider>
  );
  return renderHook(() => useSessionRules(SID), { wrapper }).result.current;
}

describe('useSessionRules: the page source `rules`', () => {
  it('throws with an actionable message without the GuardrailsFeedProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useSessionRules(SID))).toThrow(/GuardrailsFeedProvider/);
  });

  it('is loading while the source has not answered (or is skipped: no session in the URL), and requests nothing itself', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(stateOf(undefined)).toEqual({ kind: 'loading' });
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('is ok with the answer of this session, whatever the case of the id', () => {
    const data = answer({ sessionId: SID.toUpperCase() });
    expect(stateOf(data)).toEqual({ kind: 'ok', data });
  });

  it('is loading while the answer on hand belongs to another session (the selection just changed)', () => {
    expect(stateOf(answer({ sessionId: OTHER }))).toEqual({ kind: 'loading' });
  });

  it('a plugin failure is an error with its text, never an empty list', () => {
    expect(stateOf(answer({ ok: false, code: 'timeout', errorText: 'Too slow.' }))).toEqual({ kind: 'error', text: 'Too slow.' });
  });

  it('a failure served as data (no session id) is an error with its text', () => {
    expect(stateOf({ ok: false, errorText: 'No session x in the registry. Wait.' })).toEqual({ kind: 'error', text: 'No session x in the registry. Wait.' });
  });

  it('an answer of another shape is said, never read as no rule', () => {
    const state = stateOf({ ok: true, sessionId: SID } as unknown as RulesSourceValue);
    expect(state.kind === 'error' ? state.text : '').toMatch(/guardrail categories of this session came back in a shape/);
  });
});
