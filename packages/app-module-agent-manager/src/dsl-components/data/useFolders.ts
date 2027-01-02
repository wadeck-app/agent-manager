import { useCallback, useEffect, useRef, useState } from 'react';
import type { FolderCheckResponse, FolderListResponse, FolderRecentResponse, FolderRootsResponse, FolderSearchResponse } from '../shared.js';
import type { ActionResult } from '../ui/actions/actionResult.js';
import { useSettlers } from '../ui/actions/useSettlers.js';
import { useFeedActions, type FeedActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { failureText, runAction } from './http.js';

/** A request in flight, answered, or failed with what to do. `code` is the server's machine code of the failure, when it sent one. */
export type Loadable<T> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'failed'; text: string; code?: string };

type Answer<T> = { ok: true; value: T } | { ok: false; text: string; code?: string };

/** A failure sent as `{ ok: false, error }` with a 2xx status (nothing today: every folder failure is a 4xx) is still a failure, with its text. */
function unwrap<T extends { ok: boolean }>(result: { ok: true; value: T } | { ok: false; text: string; code?: string }): Answer<Extract<T, { ok: true }>> {
  if (!result.ok) {
    return result;
  }
  if (!result.value.ok) {
    return { ok: false, text: failureText(result.value, 200) };
  }
  return { ok: true, value: result.value as Extract<T, { ok: true }> };
}

// The reads are the page's `$actions` (`useFeedActions`): a failure of the shell fetcher is the text of `runAction`. They may overlap (typing, a second mount), so each caller keeps only its latest answer.
export const loadFolderList = async (actions: FeedActions, path: string) => unwrap(await runAction<FolderListResponse>(() => actions.listFolders({ path })));
export const loadFolderRoots = async (actions: FeedActions) => unwrap(await runAction<FolderRootsResponse>(() => actions.readFolderRoots()));
export const loadFolderRecent = async (actions: FeedActions) => unwrap(await runAction<FolderRecentResponse>(() => actions.readFolderRecent()));
export const loadFolderSearch = async (actions: FeedActions, query: string) => unwrap(await runAction<FolderSearchResponse>(() => actions.searchFolders({ q: query })));

function toLoadable<T>(answer: Answer<T>): Loadable<T> {
  return answer.ok ? { status: 'ready', value: answer.value } : { status: 'failed', text: answer.text, ...(answer.code === undefined ? {} : { code: answer.code }) };
}

/**
 * Runs `load` when the component mounts and again on `retry`; an answer that arrives after the unmount or a newer request is dropped. A retry after a failure keeps
 * the failure on screen (so its Retry button stays and says what the new answer was) instead of going back to loading; `retry` settles with that answer.
 */
function useLoaded<T>(load: (actions: FeedActions) => Promise<Answer<T>>): { state: Loadable<T>; retry: () => Promise<ActionResult> } {
  const { wait, settle } = useSettlers();
  const actions = useFeedActions();
  const [state, setState] = useState<Loadable<T>>({ status: 'loading' });
  const [tick, setTick] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  useEffect(() => {
    // The read is not cancellable (a page action): an answer that arrives after the unmount or a newer run is dropped.
    let current = true;
    setState((before) => (before.status === 'failed' ? before : { status: 'loading' }));
    void loadRef.current(actionsRef.current).then((answer) => {
      if (current) {
        setState(toLoadable(answer));
        settle(answer.ok ? { ok: true } : { ok: false, message: answer.text });
      }
    });
    return () => {
      current = false;
    };
  }, [tick, settle]);
  const retry = useCallback(() => {
    const answered = wait();
    setTick((value) => value + 1);
    return answered;
  }, [wait]);
  return { state, retry };
}

export const useFolderRoots = () => useLoaded(loadFolderRoots);
export const useFolderRecent = () => useLoaded(loadFolderRecent);

type ListOk = Extract<FolderListResponse, { ok: true }>;

/**
 * The listings a picker has opened, by path: `ensure` loads a folder once (nothing happens when it is loaded or loading), `reload` asks again after a failure.
 * Answers that arrive after the unmount are dropped. The listing of a folder is never refreshed behind the user's back: it is as it was when opened.
 */
export function useFolderLists(): { lists: Readonly<Record<string, Loadable<ListOk>>>; ensure: (path: string) => void; reload: (path: string) => Promise<ActionResult> } {
  const actions = useFeedActions();
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const [lists, setLists] = useState<Record<string, Loadable<ListOk>>>({});
  const asked = useRef(new Set<string>());
  // A flag, not an AbortController: React may run the effect twice (strict mode) and a request made in between must still be answered.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // A reload after a failure keeps the failure on screen (its Retry button stays and says what the new answer was); the promise settles with that answer.
  const run = useCallback((path: string): Promise<ActionResult> => {
    asked.current.add(path);
    setLists((current) => (current[path]?.status === 'failed' ? current : { ...current, [path]: { status: 'loading' } }));
    return loadFolderList(actionsRef.current, path).then((answer): ActionResult => {
      if (mounted.current) {
        setLists((current) => ({ ...current, [path]: toLoadable(answer) }));
      }
      return answer.ok ? { ok: true } : { ok: false, message: answer.text };
    });
  }, []);
  const ensure = useCallback(
    (path: string): void => {
      if (!asked.current.has(path)) {
        void run(path);
      }
    },
    [run],
  );
  return { lists, ensure, reload: run };
}

/** The search of the known projects: `query` is debounced (`delayMs`), an older answer never replaces a newer one. `undefined` asks nothing (the caller shows something else). */
export function useFolderSearch(query: string | undefined, delayMs = 180): Loadable<Extract<FolderSearchResponse, { ok: true }>> | undefined {
  const actions = useFeedActions();
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const [state, setState] = useState<Loadable<Extract<FolderSearchResponse, { ok: true }>>>({ status: 'loading' });
  useEffect(() => {
    if (query === undefined) {
      return;
    }
    // Latest wins: the cleanup of a newer query (or the unmount) drops the answer of this one.
    let current = true;
    setState({ status: 'loading' });
    const timer = setTimeout(() => {
      void loadFolderSearch(actionsRef.current, query).then((answer) => {
        if (current) {
          setState(toLoadable(answer));
        }
      });
    }, delayMs);
    return () => {
      clearTimeout(timer);
      current = false;
    };
  }, [query, delayMs]);
  return query === undefined ? undefined : state;
}

export const loadFolderCheck = async (actions: FeedActions, path: string) => unwrap(await runAction<FolderCheckResponse>(() => actions.checkFolder({ path })));

/** What the check of the typed path says. `idle`: nothing to ask (empty, or the path is already refused by the form). `failed`: the question could not be answered (the text says why). */
export type FolderCheck = { status: 'idle' } | { status: 'checking' } | { status: 'ok' } | { status: 'missing' } | { status: 'not-folder' } | { status: 'failed'; text: string };

/**
 * Asks the backend, after a pause (`delayMs`), whether `path` exists and is a folder. `path` undefined asks nothing. The answer belongs to the path it was asked for: when
 * the path changes the state is `checking` at once (an answer for another path is never shown), an older answer never replaces a newer one, and nothing is kept
 * from one path to the next.
 */
export function useFolderCheck(path: string | undefined, delayMs = 350): FolderCheck {
  const actions = useFeedActions();
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const [answered, setAnswered] = useState<{ path: string; check: FolderCheck } | undefined>(undefined);
  useEffect(() => {
    if (path === undefined) {
      return;
    }
    // Latest wins: the cleanup of a newer path (or the unmount) drops the answer of this one.
    let current = true;
    const timer = setTimeout(() => {
      void loadFolderCheck(actionsRef.current, path).then((answer) => {
        if (!current) {
          return;
        }
        const check: FolderCheck = !answer.ok ? { status: 'failed', text: answer.text } : !answer.value.exists ? { status: 'missing' } : answer.value.isDirectory ? { status: 'ok' } : { status: 'not-folder' };
        setAnswered({ path, check });
      });
    }, delayMs);
    return () => {
      clearTimeout(timer);
      current = false;
    };
  }, [path, delayMs]);
  if (path === undefined) {
    return { status: 'idle' };
  }
  return answered !== undefined && answered.path === path ? answered.check : { status: 'checking' };
}
