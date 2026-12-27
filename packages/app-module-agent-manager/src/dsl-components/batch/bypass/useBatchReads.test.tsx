import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { FeedActions, PageActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { FeedHost } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { row } from '#commons/situations/sessions.js';
import type { CliGrantDto, RuleCategoryDto, SessionGrantsDto, SessionRulesDto } from '#dsl-components/shared.js';
import { useBatchGrants, useBatchRules } from './useBatchReads.js';

const wrapper = (actions: PageActions) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <FeedHost actions={actions}>{children}</FeedHost>;
  };

const rule = (name: string): RuleCategoryDto => ({ name, decision: 'deny', source: 'default', bypassable: true, hardcoded: false });
const rulesOf = (categories: RuleCategoryDto[]): SessionRulesDto => ({ ok: true, code: '', sessionId: 's', cwd: '/w', cwdNote: '', configPath: '', configPresent: false, configError: '', categories, errorText: '' });
const grantsOf = (grants: CliGrantDto[]): SessionGrantsDto => ({ ok: true, code: '', sessionId: 's', cwd: '/w', cwdNote: '', grants, errorText: '' });

const shopA = row({ displayName: 'shop-owner', cwd: '/w/shop' });
const shopB = row({ displayName: 'shop-helper', cwd: '/w/shop' });
const api = row({ displayName: 'api-owner', cwd: '/w/api' });

describe('useBatchRules (readRules)', () => {
  it('reads the first session of each folder, with its id, and keeps the categories every folder has', async () => {
    const readRules = vi.fn<FeedActions['readRules']>(async ({ sessionId }) => rulesOf(sessionId === api.sessionId ? [rule('rm'), rule('kill')] : [rule('rm'), rule('git-push')]));
    const { result } = renderHook(() => useBatchRules([shopA, shopB, api]), { wrapper: wrapper({ readRules }) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(readRules.mock.calls.map(([payload]) => payload.sessionId).sort()).toEqual([shopA.sessionId, api.sessionId].sort());
    expect(result.current.categories.map((category) => category.name)).toEqual(['rm']);
    expect(result.current.problems).toEqual([]);
  });

  it('a folder that cannot be read is a problem with its sessions and the text of the refusal', async () => {
    const readRules = vi.fn<FeedActions['readRules']>(async ({ sessionId }) => {
      if (sessionId === api.sessionId) {
        throw new Error('The plugin did not answer. Check it is installed.');
      }
      return rulesOf([rule('rm')]);
    });
    const { result } = renderHook(() => useBatchRules([shopA, api]), { wrapper: wrapper({ readRules }) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.problems).toEqual([{ names: ['api-owner'], text: 'The plugin did not answer. Check it is installed.' }]);
  });

  it('says how to wire the page when the action is not passed (no page around the hook)', async () => {
    const { result } = renderHook(() => useBatchRules([shopA]));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.problems[0]?.text).toMatch(/does not run \$actions\.readRules/);
  });

  it('a new selection drops the answers of the older one (latest wins)', async () => {
    const release: Record<string, () => void> = {};
    const readRules = vi.fn<FeedActions['readRules']>(({ sessionId }) => new Promise((resolve) => (release[sessionId] = () => resolve(rulesOf([rule(sessionId === shopA.sessionId ? 'old' : 'new')])))));
    const { result, rerender } = renderHook(({ rows }) => useBatchRules(rows), { initialProps: { rows: [shopA] }, wrapper: wrapper({ readRules }) });
    await waitFor(() => expect(readRules).toHaveBeenCalledTimes(1));
    rerender({ rows: [api] });
    await waitFor(() => expect(readRules).toHaveBeenCalledTimes(2));
    release[api.sessionId]?.();
    await waitFor(() => expect(result.current.loading).toBe(false));
    release[shopA.sessionId]?.();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(result.current.categories.map((category) => category.name)).toEqual(['new']);
  });
});

describe('useBatchGrants (readGrants)', () => {
  const grant = { id: 'g1', category: 'rm', mode: 'once', rationale: 'r' } as unknown as CliGrantDto;

  it('reads each session with its id, in the order of the selection, with the progress, and lists the sessions without a bypass', async () => {
    const readGrants = vi.fn<FeedActions['readGrants']>(async ({ sessionId }) => grantsOf(sessionId === api.sessionId ? [grant] : []));
    const { result } = renderHook(() => useBatchGrants([shopA, api]), { wrapper: wrapper({ readGrants }) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(readGrants).toHaveBeenCalledWith({ sessionId: shopA.sessionId });
    expect(readGrants).toHaveBeenCalledWith({ sessionId: api.sessionId });
    expect(result.current).toMatchObject({ done: 2, total: 2, empty: ['shop-owner'], problems: [] });
    expect(result.current.entries.map((entry) => entry.name)).toEqual(['api-owner']);
  });

  it('a refusal is said for that session, never shown as "no bypass"', async () => {
    const readGrants = vi.fn<FeedActions['readGrants']>(async ({ sessionId }) => {
      if (sessionId === shopA.sessionId) {
        throw new Error('The session is unknown. Reload the list.');
      }
      return grantsOf([]);
    });
    const { result } = renderHook(() => useBatchGrants([shopA, api]), { wrapper: wrapper({ readGrants }) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.problems).toEqual([{ names: ['shop-owner'], text: 'The session is unknown. Reload the list.' }]);
    expect(result.current.empty).toEqual(['api-owner']);
  });

  it('says how to wire the page when the action is not passed (no page around the hook)', async () => {
    const { result } = renderHook(() => useBatchGrants([shopA]));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.problems[0]?.text).toMatch(/does not run \$actions\.readGrants/);
  });
});

describe('useBatchRules (progress, cache, parallel reads)', () => {
  const folders = (count: number) => Array.from({ length: count }, (_, index) => row({ displayName: `s${index}`, cwd: `/w/f${index}` }));

  it('counts the folders read so far and offers the categories of those already read', async () => {
    const release: Record<string, () => void> = {};
    const readRules = vi.fn<FeedActions['readRules']>(({ sessionId }) => new Promise((resolve) => (release[sessionId] = () => resolve(rulesOf([rule('rm'), rule(sessionId === api.sessionId ? 'kill' : 'git-push')])))));
    const { result } = renderHook(() => useBatchRules([shopA, api]), { wrapper: wrapper({ readRules }) });
    await waitFor(() => expect(readRules).toHaveBeenCalledTimes(2));
    expect(result.current).toMatchObject({ loading: true, done: 0, total: 2, categories: [] });
    release[shopA.sessionId]?.();
    await waitFor(() => expect(result.current.done).toBe(1));
    expect(result.current.loading).toBe(true);
    expect(result.current.categories.map((category) => category.name)).toEqual(['rm', 'git-push']);
    release[api.sessionId]?.();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current).toMatchObject({ done: 2, total: 2, notShared: ['git-push', 'kill'] });
    expect(result.current.categories.map((category) => category.name)).toEqual(['rm']);
  });

  it('a folder that failed counts as done and is a problem', async () => {
    const readRules = vi.fn<FeedActions['readRules']>(async ({ sessionId }) => {
      if (sessionId === api.sessionId) {
        throw new Error('The plugin did not answer.');
      }
      return rulesOf([rule('rm')]);
    });
    const { result } = renderHook(() => useBatchRules([shopA, api]), { wrapper: wrapper({ readRules }) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current).toMatchObject({ done: 2, total: 2 });
    expect(result.current.problems).toHaveLength(1);
  });

  it('reads at most 4 folders at the same time', async () => {
    let inFlight = 0;
    let peak = 0;
    const readRules = vi.fn<FeedActions['readRules']>(async () => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return rulesOf([rule('rm')]);
    });
    const many = folders(10);
    const { result } = renderHook(() => useBatchRules(many), { wrapper: wrapper({ readRules }) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(readRules).toHaveBeenCalledTimes(10);
    expect(peak).toBe(4);
  });

  it('opening the dialog again on the same folders reuses the answers (no read, no wait)', async () => {
    const readRules = vi.fn<FeedActions['readRules']>(async () => rulesOf([rule('rm')]));
    const first = renderHook(() => useBatchRules([shopA, api]), { wrapper: wrapper({ readRules }) });
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    first.unmount();
    expect(readRules).toHaveBeenCalledTimes(2);
    const second = renderHook(() => useBatchRules([shopB, api]), { wrapper: wrapper({ readRules }) });
    await waitFor(() => expect(second.result.current.loading).toBe(false));
    expect(readRules).toHaveBeenCalledTimes(2);
    expect(second.result.current).toMatchObject({ done: 2, total: 2 });
    expect(second.result.current.categories.map((category) => category.name)).toEqual(['rm']);
  });

  it('an answer older than the cache life is read again, and a failure is never kept', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      let fail = true;
      const readRules = vi.fn<FeedActions['readRules']>(async () => {
        if (fail) {
          throw new Error('The plugin did not answer.');
        }
        return rulesOf([rule('rm')]);
      });
      const first = renderHook(() => useBatchRules([shopA]), { wrapper: wrapper({ readRules }) });
      await waitFor(() => expect(first.result.current.loading).toBe(false));
      expect(first.result.current.problems).toHaveLength(1);
      first.unmount();
      fail = false;
      const second = renderHook(() => useBatchRules([shopA]), { wrapper: wrapper({ readRules }) });
      await waitFor(() => expect(second.result.current.loading).toBe(false));
      expect(readRules).toHaveBeenCalledTimes(2);
      expect(second.result.current.problems).toEqual([]);
      second.unmount();
      vi.setSystemTime(Date.now() + 3 * 60_000);
      const third = renderHook(() => useBatchRules([shopA]), { wrapper: wrapper({ readRules }) });
      await waitFor(() => expect(third.result.current.loading).toBe(false));
      expect(readRules).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });
});
