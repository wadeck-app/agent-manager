import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { BackgroundTasksOk, GuardrailsOverviewDto, ModelsOk, OwnedListOk, SessionGrantsDto, SessionRulesDto } from '../deps.js';

/** What the page source `guardrails` (GET /guardrails/overview, polled by the view) says, read by the Permissions feed of the detail pane. */
export interface GuardrailsFeed {
  /** The last good answer, kept while a refresh fails. Undefined until the first good answer. */
  overview: GuardrailsOverviewDto | undefined;
  /** Why the last answer failed ("message. hint"), empty when it worked. */
  error: string;
  /** No answer yet (the first poll is running). */
  loading: boolean;
  /** The page source `grants` (CLI bypasses of the selected session): undefined while loading or when no session is selected (the runtime skips the source). */
  grants: GrantsSourceValue | undefined;
  /** The page source `rules` (categories of the plugin for the folder of the selected session): undefined while loading or when no session is selected. */
  rules: RulesSourceValue | undefined;
  /** The page source `backgroundTasks` (background calls of the selected session not seen finished): undefined while loading or when no session is selected. */
  backgroundTasks: BackgroundTasksSourceValue | undefined;
  /** The page source `models` (GET /models: the older model versions valid for the provider of the daemon): undefined while loading. Read at mount of the page and when asked. */
  models: ModelsSourceValue | undefined;
  /** The page source `owned` (GET /owned: the daemon's record of every owned session): undefined while loading. Read at mount of the page and when asked. */
  owned: OwnedSourceValue | undefined;
  /** Re-runs a page source now (the poll keeps its own rhythm; `grants`, `rules`, `backgroundTasks`, `models` and `owned` only run at mount, on a session change (the first three) and here). */
  refresh: (source: FeedSource) => void;
}

/** The page sources the feed can re-run. */
export type FeedSource = 'guardrails' | 'grants' | 'rules' | 'backgroundTasks' | 'models' | 'owned';

const Context = createContext<GuardrailsFeed | null>(null);

/** The prop of the page source: the answer, `{ ok: false, errorText }` when the route answered an error as data, undefined while loading. */
export type GuardrailsSourceValue = GuardrailsOverviewDto | { ok: false; errorText: string };

/** The prop of the page source `grants`: the answer for ONE session, or the route's failure served as data (`inlineErrors`: no session id, only `errorText`). */
export type GrantsSourceValue = SessionGrantsDto | { ok: false; errorText: string };

/** The prop of the page source `rules`: the answer for ONE session, or the route's failure served as data (`inlineErrors`: no session id, only `errorText`). */
export type RulesSourceValue = SessionRulesDto | { ok: false; errorText: string };

/** The prop of the page source `backgroundTasks`: the answer for ONE session (`sessionId` when ok), or the route's failure served as data (only `errorText`, plus the nested `error` of the route). */
export type BackgroundTasksSourceValue = BackgroundTasksOk | { ok: false; errorText: string };

/** The prop of the page source `models`: the answer, or the route's failure served as data (`inlineErrors`: only `errorText`, plus the nested `error` of the route). */
export type ModelsSourceValue = ModelsOk | { ok: false; errorText: string };

/** The prop of the page source `owned`: the answer, or the route's failure served as data (`errorText`, whether the route or the daemon failed). */
export type OwnedSourceValue = OwnedListOk | { ok: false; errorText: string };

interface ProviderProps {
  guardrails: GuardrailsSourceValue | undefined;
  grants: GrantsSourceValue | undefined;
  rules: RulesSourceValue | undefined;
  backgroundTasks: BackgroundTasksSourceValue | undefined;
  models: ModelsSourceValue | undefined;
  owned: OwnedSourceValue | undefined;
  onRefresh: ((source?: string) => Promise<void>) | undefined;
  children: ReactNode;
}

/** Feeds the detail pane from the `guardrails` source of the page: the view owns the request and the poll, nothing below fetches the overview. */
export function GuardrailsFeedProvider({ guardrails, grants, rules, backgroundTasks, models, owned, onRefresh, children }: ProviderProps) {
  // The last good answer stays visible while a later one fails (the badge must not blink to "nothing").
  const [lastGood, setLastGood] = useState<GuardrailsOverviewDto | undefined>(undefined);
  if (guardrails !== undefined && guardrails.ok && guardrails !== lastGood) {
    setLastGood(guardrails);
  }
  const error = guardrails !== undefined && !guardrails.ok ? guardrails.errorText : '';
  const loading = guardrails === undefined;
  const refresh = useCallback((source: FeedSource) => {
    void onRefresh?.(source);
  }, [onRefresh]);
  const value = useMemo(() => ({ overview: lastGood, error, loading, grants, rules, backgroundTasks, models, owned, refresh }), [lastGood, error, loading, grants, rules, backgroundTasks, models, owned, refresh]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** The feed of the page source; throws without a provider (a silent default would show "no bypass" for a page that never loaded them). */
export function useGuardrailsFeed(): GuardrailsFeed {
  const value = useContext(Context);
  if (value === null) {
    throw new Error('No GuardrailsFeedProvider above this component: the Permissions feed reads the page sources `guardrails`, `grants`, `rules`, `backgroundTasks`, `models` and `owned`. Mount it in the Workspace (props guardrails/grants/rules/backgroundTasks/models/owned/onRefresh of agent-manager:AgentWorkspace) or, in a test, wrap with it.');
  }
  return value;
}
