import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { GuardrailsFeedProvider, type ModelsSourceValue } from '../detail/permissions/GuardrailsFeedContext.js';
import { overview } from '@/commons/situations/permissions.js';
import { useModels } from './useModels.js';

const OK: ModelsSourceValue = { ok: true, provider: { kind: 'bedrock', evidence: [] }, choices: [{ value: 'id-1', label: 'Haiku', hint: 'Exact id' }], note: 'a note' };

function wrapperOf(models: ModelsSourceValue | undefined, onRefresh = vi.fn(async () => undefined)) {
  return ({ children }: { children: ReactNode }) => (
    <GuardrailsFeedProvider guardrails={overview([])} grants={undefined} rules={undefined} backgroundTasks={undefined} models={models} owned={undefined} onRefresh={onRefresh}>
      {children}
    </GuardrailsFeedProvider>
  );
}

describe('useModels (page source models)', () => {
  it('is loading until the source answers, then ready with the choices and the note', () => {
    expect(renderHook(() => useModels(), { wrapper: wrapperOf(undefined) }).result.current).toEqual({ status: 'loading' });
    expect(renderHook(() => useModels(), { wrapper: wrapperOf(OK) }).result.current).toEqual({ status: 'ready', choices: OK.choices, note: 'a note' });
  });

  it('says why when the route failed (errorText served as data), and asks again once at mount', () => {
    const onRefresh = vi.fn(async () => undefined);
    const { result } = renderHook(() => useModels(), { wrapper: wrapperOf({ ok: false, errorText: 'The daemon is not running. Start it.' }, onRefresh) });
    expect(result.current).toEqual({ status: 'failed', text: 'The daemon is not running. Start it.' });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onRefresh).toHaveBeenCalledWith('models');
  });

  it('a stopped daemon is flagged (the hint must not repeat the CLI command: the dialog has the Start button)', () => {
    const answer: ModelsSourceValue = { ok: false, errorText: 'the daemon is not running. run `agent-manager start --detach`', error: { code: 'daemon-not-running' } };
    const { result } = renderHook(() => useModels(), { wrapper: wrapperOf(answer) });
    expect(result.current).toMatchObject({ status: 'failed', daemonDown: true });
  });

  it('does not ask again when the answer is good or not there yet (the page loads it itself)', () => {
    const onRefresh = vi.fn(async () => undefined);
    renderHook(() => useModels(), { wrapper: wrapperOf(OK, onRefresh) });
    renderHook(() => useModels(), { wrapper: wrapperOf(undefined, onRefresh) });
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('throws without a feed provider, naming what to mount', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useModels())).toThrow(/No GuardrailsFeedProvider/);
    vi.restoreAllMocks();
  });
});
