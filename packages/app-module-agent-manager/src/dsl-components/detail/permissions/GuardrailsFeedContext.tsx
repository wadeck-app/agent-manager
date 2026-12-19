import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { GuardrailsOverviewDto } from '../deps.js';

/** What the page source `guardrails` (GET /guardrails/overview, polled by the view) says, read by the Permissions feed of the detail pane. */
export interface GuardrailsFeed {
  /** The last good answer, kept while a refresh fails. Undefined until the first good answer. */
  overview: GuardrailsOverviewDto | undefined;
  /** Why the last answer failed ("message. hint"), empty when it worked. */
  error: string;
  /** No answer yet (the first poll is running). */
  loading: boolean;
  /** Re-runs the page source now (the poll keeps its own rhythm). */
  refresh: () => void;
}

const Context = createContext<GuardrailsFeed | null>(null);

/** The prop of the page source: the answer, `{ ok: false, errorText }` when the route answered an error as data, undefined while loading. */
export type GuardrailsSourceValue = GuardrailsOverviewDto | { ok: false; errorText: string };

interface ProviderProps {
  guardrails: GuardrailsSourceValue | undefined;
  onRefresh: ((source?: string) => Promise<void>) | undefined;
  children: ReactNode;
}

/** Feeds the detail pane from the `guardrails` source of the page: the view owns the request and the poll, nothing below fetches the overview. */
export function GuardrailsFeedProvider({ guardrails, onRefresh, children }: ProviderProps) {
  // The last good answer stays visible while a later one fails (the badge must not blink to "nothing").
  const [lastGood, setLastGood] = useState<GuardrailsOverviewDto | undefined>(undefined);
  if (guardrails !== undefined && guardrails.ok && guardrails !== lastGood) {
    setLastGood(guardrails);
  }
  const error = guardrails !== undefined && !guardrails.ok ? guardrails.errorText : '';
  const loading = guardrails === undefined;
  const refresh = useCallback(() => {
    void onRefresh?.('guardrails');
  }, [onRefresh]);
  const value = useMemo(() => ({ overview: lastGood, error, loading, refresh }), [lastGood, error, loading, refresh]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** The feed of the page source; throws without a provider (a silent default would show "no bypass" for a page that never loaded them). */
export function useGuardrailsFeed(): GuardrailsFeed {
  const value = useContext(Context);
  if (value === null) {
    throw new Error('No GuardrailsFeedProvider above this component: the Permissions feed reads the page source `guardrails`. Mount it in the Workspace (props guardrails/onRefresh of agent-manager:AgentWorkspace) or, in a test, wrap with it.');
  }
  return value;
}
