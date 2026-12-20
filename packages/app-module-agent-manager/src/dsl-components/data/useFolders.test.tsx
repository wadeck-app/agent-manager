import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { markMessage } from '@/commons/errorMarks.js';
import type { PageActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { FeedHost } from '../detail/permissions/renderWithFeed.js';
import type { FolderCheckOk, FolderListOk, FolderRecentOk, FolderRootsOk, FolderSearchOk } from '../shared.js';
import { useFolderCheck, useFolderLists, useFolderRecent, useFolderRoots, useFolderSearch } from './useFolders.js';

/** The page around the hook, with the runners of the page `$actions` the test gives (`$ctx.listFolders`...); the others reject as the real page does when it does not wire them. */
function pageOf(actions: PageActions) {
  return ({ children }: { children: ReactNode }) => <FeedHost actions={actions}>{children}</FeedHost>;
}

const ROOTS: FolderRootsOk = { ok: true, roots: [{ path: '/work', name: 'work', source: 'config' }], configFile: 'config.yml', configProblem: '', note: '' };
const RECENT: FolderRecentOk = { ok: true, folders: [], warnings: [] };
const listing = (path: string): FolderListOk => ({ ok: true, path, name: path, parent: null, breadcrumbs: [], entries: [], truncated: false, limit: 300, skipped: 0, hasGit: false, warnings: [] });
const searched = (query: string): FolderSearchOk => ({ ok: true, query, results: [], truncated: false, scanned: 0, warnings: [] });
const checked = (path: string, exists: boolean): FolderCheckOk => ({ ok: true, path, exists, isDirectory: exists });

/** A call of the page action that stays open until the test answers it. */
function gate<T>() {
  let release: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => (release = resolve));
  return { promise, release };
}

describe('useFolderRoots and useFolderRecent (readFolderRoots, readFolderRecent)', () => {
  it('are loading, then ready with the answer of the page action (no payload)', async () => {
    const readFolderRoots = vi.fn(async () => ROOTS);
    const readFolderRecent = vi.fn(async () => RECENT);
    const roots = renderHook(() => useFolderRoots(), { wrapper: pageOf({ readFolderRoots }) });
    const recent = renderHook(() => useFolderRecent(), { wrapper: pageOf({ readFolderRecent }) });
    expect(roots.result.current.state).toEqual({ status: 'loading' });
    await waitFor(() => expect(roots.result.current.state).toEqual({ status: 'ready', value: ROOTS }));
    await waitFor(() => expect(recent.result.current.state).toEqual({ status: 'ready', value: RECENT }));
    expect(readFolderRoots).toHaveBeenCalledWith();
  });

  it('say the text of the refusal, and Retry asks again and settles with the new answer', async () => {
    const readFolderRoots = vi.fn().mockRejectedValueOnce(new Error('The roots cannot be read. Check config.yml.')).mockResolvedValueOnce(ROOTS);
    const { result } = renderHook(() => useFolderRoots(), { wrapper: pageOf({ readFolderRoots }) });
    await waitFor(() => expect(result.current.state).toEqual({ status: 'failed', text: 'The roots cannot be read. Check config.yml.' }));
    // The retry is started inside `act` (its effect must run), its answer awaited outside it.
    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.retry();
    });
    let settled: unknown;
    await act(async () => {
      settled = await pending;
    });
    expect(settled).toEqual({ ok: true });
    expect(result.current.state).toEqual({ status: 'ready', value: ROOTS });
  });

  it('an answer that is `{ ok: false }` with a 2xx status is a failure with its text', async () => {
    const readFolderRecent = vi.fn(async () => ({ ok: false, error: { code: 'x', message: 'The registry is unreadable', hint: 'Fix it' } }));
    const { result } = renderHook(() => useFolderRecent(), { wrapper: pageOf({ readFolderRecent }) });
    await waitFor(() => expect(result.current.state).toEqual({ status: 'failed', text: 'The registry is unreadable. Fix it' }));
  });

  it('say how to wire the page when the action is not passed (no page around the hook)', async () => {
    const { result } = renderHook(() => useFolderRoots());
    await waitFor(() => expect(result.current.state.status).toBe('failed'));
    expect(result.current.state).toMatchObject({ text: expect.stringMatching(/does not run \$actions\.readFolderRoots/) });
  });
});

describe('useFolderLists (listFolders)', () => {
  it('lists a folder once (ensure twice asks once), with the path as the payload', async () => {
    const listFolders = vi.fn(async ({ path }: { path: string }) => listing(path));
    const { result } = renderHook(() => useFolderLists(), { wrapper: pageOf({ listFolders }) });
    act(() => {
      result.current.ensure('/work');
      result.current.ensure('/work');
    });
    await waitFor(() => expect(result.current.lists['/work']).toEqual({ status: 'ready', value: listing('/work') }));
    expect(listFolders).toHaveBeenCalledTimes(1);
    expect(listFolders).toHaveBeenCalledWith({ path: '/work' });
  });

  it('keeps the code of a path outside the roots (the picker says it is accepted as typed), and reload asks again', async () => {
    const listFolders = vi.fn().mockRejectedValueOnce(new Error(markMessage('folder-not-browsable', '/x is outside the folders that can be browsed. Add a root.'))).mockResolvedValueOnce(listing('/x'));
    const { result } = renderHook(() => useFolderLists(), { wrapper: pageOf({ listFolders }) });
    act(() => result.current.ensure('/x'));
    await waitFor(() => expect(result.current.lists['/x']).toEqual({ status: 'failed', text: '/x is outside the folders that can be browsed. Add a root.', code: 'folder-not-browsable' }));
    // The retry is started inside `act` (its effect must run), its answer awaited outside it.
    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.reload('/x');
    });
    let settled: unknown;
    await act(async () => {
      settled = await pending;
    });
    expect(settled).toEqual({ ok: true });
    expect(result.current.lists['/x']).toEqual({ status: 'ready', value: listing('/x') });
  });

  it('drops the answer that arrives after the unmount', async () => {
    const open = gate<FolderListOk>();
    const listFolders = vi.fn(() => open.promise);
    const { result, unmount } = renderHook(() => useFolderLists(), { wrapper: pageOf({ listFolders }) });
    act(() => result.current.ensure('/work'));
    unmount();
    await act(async () => open.release(listing('/work')));
    expect(listFolders).toHaveBeenCalledTimes(1);
  });
});

describe('useFolderSearch (searchFolders)', () => {
  it('asks nothing without a query', () => {
    const searchFolders = vi.fn(async ({ q }: { q: string }) => searched(q));
    const { result } = renderHook(() => useFolderSearch(undefined, 0), { wrapper: pageOf({ searchFolders }) });
    expect(result.current).toBeUndefined();
    expect(searchFolders).not.toHaveBeenCalled();
  });

  it('keeps only the latest answer: an older search that answers late never replaces the newer one', async () => {
    const first = gate<FolderSearchOk>();
    const searchFolders = vi.fn(({ q }: { q: string }) => (q === 'sh' ? first.promise : Promise.resolve(searched(q))));
    const { result, rerender } = renderHook(({ query }) => useFolderSearch(query, 0), { initialProps: { query: 'sh' as string | undefined }, wrapper: pageOf({ searchFolders }) });
    await waitFor(() => expect(searchFolders).toHaveBeenCalledWith({ q: 'sh' }));
    rerender({ query: 'shop' });
    await waitFor(() => expect(result.current).toEqual({ status: 'ready', value: searched('shop') }));
    await act(async () => first.release(searched('sh')));
    expect(result.current).toEqual({ status: 'ready', value: searched('shop') });
  });

  it('says why the search failed', async () => {
    const searchFolders = vi.fn().mockRejectedValue(new Error("'q' has 600 characters, the limit is 500. Type fewer characters."));
    const { result } = renderHook(() => useFolderSearch('x', 0), { wrapper: pageOf({ searchFolders }) });
    await waitFor(() => expect(result.current).toEqual({ status: 'failed', text: "'q' has 600 characters, the limit is 500. Type fewer characters." }));
  });
});

describe('useFolderCheck (checkFolder)', () => {
  it('is idle without a path, checking at once for a new path, then says what the folder is', async () => {
    const checkFolder = vi.fn(async ({ path }: { path: string }) => checked(path, path !== '/gone'));
    const { result, rerender } = renderHook(({ path }) => useFolderCheck(path, 0), { initialProps: { path: undefined as string | undefined }, wrapper: pageOf({ checkFolder }) });
    expect(result.current).toEqual({ status: 'idle' });
    rerender({ path: '/work' });
    expect(result.current).toEqual({ status: 'checking' });
    await waitFor(() => expect(result.current).toEqual({ status: 'ok' }));
    expect(checkFolder).toHaveBeenCalledWith({ path: '/work' });
    rerender({ path: '/gone' });
    await waitFor(() => expect(result.current).toEqual({ status: 'missing' }));
  });

  it('never shows the answer of another path: the older check that answers late is dropped', async () => {
    const first = gate<FolderCheckOk>();
    const checkFolder = vi.fn(({ path }: { path: string }) => (path === '/a' ? first.promise : Promise.resolve(checked(path, false))));
    const { result, rerender } = renderHook(({ path }) => useFolderCheck(path, 0), { initialProps: { path: '/a' as string | undefined }, wrapper: pageOf({ checkFolder }) });
    await waitFor(() => expect(checkFolder).toHaveBeenCalledWith({ path: '/a' }));
    rerender({ path: '/b' });
    await waitFor(() => expect(result.current).toEqual({ status: 'missing' }));
    await act(async () => first.release(checked('/a', true)));
    expect(result.current).toEqual({ status: 'missing' });
  });

  it('says the check failed, with the text of the refusal', async () => {
    const checkFolder = vi.fn().mockRejectedValue(new Error('The path is not absolute. Type an absolute path.'));
    const { result } = renderHook(() => useFolderCheck('rel', 0), { wrapper: pageOf({ checkFolder }) });
    await waitFor(() => expect(result.current).toEqual({ status: 'failed', text: 'The path is not absolute. Type an absolute path.' }));
  });
});
