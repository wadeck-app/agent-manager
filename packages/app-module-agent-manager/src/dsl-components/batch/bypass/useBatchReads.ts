import { useEffect, useRef, useState } from 'react';
import { runAction } from '#dsl-components/data/http.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import type { AgentRow } from '#dsl-components/data/types.js';
import type { RuleCategoryDto, SessionGrantsDto, SessionRulesDto } from '#dsl-components/shared.js';
import { commonCategories, MAX_BATCH_GRANT_SESSIONS, notSharedCategories, type GrantEntry } from './batchBypass.js';

/** Grant reads in flight at once: each one starts the plugin's script on the server, so 20 at the same time would be a burst. */
const GRANT_CONCURRENCY = 2;

/**
 * Rules reads in flight at once. Measured 2026-12-21 (dev app, 15 folders, GET only): one read answers in 80-560 ms with the deliberate 0-500 ms jitter of app-core
 * on top (at least 80 ms is the plugin script itself), so the wait is mostly jitter that overlaps well: 4 at a time is still a small burst for a ~80 ms script.
 */
const RULES_CONCURRENCY = 4;

/** How long the rules of a folder are reused across dialog opens: long enough to reopen the dialog, short enough to see an edit of the rules file soon. */
const RULES_CACHE_MS = 2 * 60_000;

/** Runs `run` over `items`, at most `limit` at a time, stopping early when `signal` aborts. `run` must not throw. */
async function eachLimited<T>(items: readonly T[], limit: number, signal: AbortSignal, run: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length && !signal.aborted) {
      const item = items[next] as T;
      next += 1;
      await run(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

const folderKey = (row: AgentRow): string => row.cwd.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase();

/** A read that failed, with the sessions it concerns and the server's words (message and fix). */
export interface ReadProblem {
  names: string[];
  text: string;
}

/** The categories read per folder (successful reads only: a failure is always read again), shared by every dialog opening for RULES_CACHE_MS. */
const rulesCache = new Map<string, { at: number; categories: RuleCategoryDto[] }>();

/** Forgets every cached rules read (tests start from none). */
export function clearRulesCache(): void {
  rulesCache.clear();
}

export interface BatchRules {
  loading: boolean;
  /** Folders whose rules are known (read, failed or reused), out of `total`. */
  done: number;
  total: number;
  /** The categories that a bypass can lift in every folder read so far (final once `loading` is false). */
  categories: RuleCategoryDto[];
  /** The categories a bypass can lift in some folder read but not in every one (left out of `categories`; the dialog says so). */
  notShared: string[];
  /** The folders whose rules could not be read: their sessions are not part of `categories`, and the server refuses them one by one if the batch includes them. */
  problems: ReadProblem[];
}

/**
 * The rules of the plugin for the folders of the selected sessions: ONE read per distinct folder (the first session of it), at most 4 at a time, reused for 2 minutes across dialog opens (a failure never is), with the progress. The category
 * list is the intersection of what a bypass can lift in each readable folder, so that the batch offers only what every session can get; a folder that cannot
 * be read is reported with its sessions (never dropped silently). The server checks each session against its OWN folder again when it grants.
 */
export function useBatchRules(rows: readonly AgentRow[]): BatchRules {
  const actions = useFeedActions();
  // The reads go through the runners of the render that started the effect, never a stale closure; a new `actions` object must not restart the reads.
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const key = rows.map((row) => row.sessionId).join(',');
  const [state, setState] = useState<BatchRules>({ loading: true, done: 0, total: 0, categories: [], notShared: [], problems: [] });
  useEffect(() => {
    const controller = new AbortController();
    const folders = new Map<string, AgentRow[]>();
    for (const row of rows.slice(0, MAX_BATCH_GRANT_SESSIONS)) {
      folders.set(folderKey(row), [...(folders.get(folderKey(row)) ?? []), row]);
    }
    const groups = [...folders.entries()];
    // One slot per folder, in the order of the selection: the categories keep the order of the first folder whichever answers first.
    const lists: (RuleCategoryDto[] | undefined)[] = groups.map(([folder]) => {
      const cached = rulesCache.get(folder);
      return cached !== undefined && Date.now() - cached.at < RULES_CACHE_MS ? cached.categories : undefined;
    });
    const problems: ReadProblem[] = [];
    let done = lists.filter((list) => list !== undefined).length;
    const snapshot = (loading: boolean): BatchRules => ({ loading, done, total: groups.length, categories: commonCategories(lists.filter((list) => list !== undefined)), notShared: notSharedCategories(lists.filter((list) => list !== undefined)), problems: [...problems] });
    setState(snapshot(done < groups.length));
    const missing = groups.filter((_, index) => lists[index] === undefined);
    void eachLimited(missing, RULES_CONCURRENCY, controller.signal, async ([folder, group]) => {
      const [first] = group;
      if (first === undefined) {
        return;
      }
      const result = await runAction<SessionRulesDto>(() => actionsRef.current.readRules({ sessionId: first.sessionId }));
      if (controller.signal.aborted) {
        return;
      }
      const names = group.map((row) => row.displayName);
      if (!result.ok) {
        problems.push({ names, text: result.text });
      } else if (typeof result.value.ok !== 'boolean' || !Array.isArray(result.value.categories)) {
        problems.push({ names, text: 'The answer of the rules route has no ok flag and categories list. Reload the page; if it persists, update agent-manager and restart app-core.' });
      } else if (!result.value.ok) {
        problems.push({ names, text: result.value.errorText });
      } else {
        lists[groups.findIndex(([candidate]) => candidate === folder)] = result.value.categories;
        rulesCache.set(folder, { at: Date.now(), categories: result.value.categories });
      }
      done += 1;
      setState(snapshot(done < groups.length));
    });
    return () => controller.abort();
  }, [key]);
  return state;
}

export interface BatchGrants {
  loading: boolean;
  done: number;
  total: number;
  entries: GrantEntry[];
  /** Sessions that were read and have no active bypass. */
  empty: string[];
  /** Sessions whose list could not be read: said, never shown as "no bypass". */
  problems: ReadProblem[];
}

/** The active bypasses of every selected session: one read per session (GET .../grants), at most 2 at a time, with the progress. */
export function useBatchGrants(rows: readonly AgentRow[]): BatchGrants {
  const actions = useFeedActions();
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const key = rows.map((row) => row.sessionId).join(',');
  const [state, setState] = useState<BatchGrants>({ loading: true, done: 0, total: rows.length, entries: [], empty: [], problems: [] });
  useEffect(() => {
    const controller = new AbortController();
    const wanted = rows.slice(0, MAX_BATCH_GRANT_SESSIONS);
    setState({ loading: true, done: 0, total: wanted.length, entries: [], empty: [], problems: [] });
    const found = new Map<string, GrantEntry[]>();
    const empty: string[] = [];
    const problems: ReadProblem[] = [];
    let done = 0;
    void eachLimited(wanted, GRANT_CONCURRENCY, controller.signal, async (row) => {
      const result = await runAction<SessionGrantsDto>(() => actionsRef.current.readGrants({ sessionId: row.sessionId }));
      if (controller.signal.aborted) {
        return;
      }
      if (!result.ok) {
        problems.push({ names: [row.displayName], text: result.text });
      } else if (typeof result.value.ok !== 'boolean' || !Array.isArray(result.value.grants)) {
        problems.push({ names: [row.displayName], text: 'The answer of the grants route has no ok flag and grants list. Reload the page; if it persists, update agent-manager and restart app-core.' });
      } else if (!result.value.ok) {
        problems.push({ names: [row.displayName], text: result.value.errorText });
      } else if (result.value.grants.length === 0) {
        empty.push(row.displayName);
      } else {
        found.set(row.sessionId, result.value.grants.map((grant) => ({ sessionId: row.sessionId, name: row.displayName, grant })));
      }
      done += 1;
      setState((previous) => ({ ...previous, done }));
    }).then(() => {
      if (!controller.signal.aborted) {
        // In the order of the selection, whatever order the answers came in.
        const entries = wanted.flatMap((row) => found.get(row.sessionId) ?? []);
        setState({ loading: false, done: wanted.length, total: wanted.length, entries, empty, problems });
      }
    });
    return () => controller.abort();
  }, [key]);
  return state;
}
