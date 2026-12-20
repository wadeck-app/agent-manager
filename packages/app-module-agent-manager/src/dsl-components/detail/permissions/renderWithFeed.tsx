import { render as renderBase, type RenderResult } from '@testing-library/react';
import { useCallback, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { failureText, runAction } from '@/dsl-components/data/http.js';
import { GuardrailsFeedProvider, type ModelsSourceValue, type OwnedSourceValue, type PageActions, type SetDefaultTransport } from './GuardrailsFeedContext.js';
import { overview } from '@/commons/situations/permissions.js';
import { fetchBackedReads, fetchBackedSource } from '@/commons/testPageReads.js';

/** A page source the stand-in below can read through the stubbed `fetch`, as the page would. */
type FetchedSource = 'models' | 'owned';

/** What the page source holds for one request (read through the fetch-backed runner of the page's `$sources`, as its `$queries` are): the body, or `{ ok: false, errorText }` (what `inlineErrors` serves). */
async function read<T extends { ok: boolean }>(source: FetchedSource): Promise<T | { ok: false; errorText: string }> {
  const result = await runAction<T>(() => fetchBackedSource(source)());
  if (!result.ok) {
    return { ok: false, errorText: result.text };
  }
  return result.value.ok ? result.value : { ...result.value, ok: false, errorText: failureText(result.value, 200) };
}

interface FeedHostProps {
  /** The sources read at mount, as the page does (default: none; a consumer of `owned` does not ask at its first mount, its test lists `owned`). */
  load?: readonly FetchedSource[];
  /** The runner of the page's `$actions.setDefaultTransport` (the page passes `$ctx.setDefaultTransport`); absent: the page is not wired for it. */
  setDefaultTransport?: SetDefaultTransport;
  /** The other runners of the page's `$actions` (absent: the page is not wired for them). */
  actions?: PageActions;
  children: ReactNode;
}

/**
 * Stand-in for the page: its GET `$actions` (the on-demand reads, `fetchBackedReads`) answered by the stubbed `fetch`, the `guardrails` source answered (no bypass, no problem), and `models` and `owned` read through the stubbed `fetch` (`stubFetch`) at mount
 * (`load`) and on each `refresh`, as the page runtime reloads a `pollAlone` source. `grants`, `rules` and `backgroundTasks` are not answered.
 */
export function FeedHost({ load = [], setDefaultTransport, actions, children }: FeedHostProps) {
  const [models, setModels] = useState<ModelsSourceValue | undefined>(undefined);
  const [owned, setOwned] = useState<OwnedSourceValue | undefined>(undefined);
  const refresh = useCallback(async (source?: string) => {
    if (source === 'models') {
      setModels(await read<Extract<ModelsSourceValue, { ok: true }>>('models'));
    } else if (source === 'owned') {
      setOwned(await read<Extract<OwnedSourceValue, { ok: true }>>('owned'));
    }
  }, []);
  useEffect(() => {
    for (const source of load) {
      void refresh(source);
    }
    // Once per mount, as the page's first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <GuardrailsFeedProvider guardrails={overview([])} grants={undefined} rules={undefined} backgroundTasks={undefined} models={models} owned={owned} onRefresh={refresh} actions={useMemo(() => ({ ...fetchBackedReads(), ...actions, ...(setDefaultTransport === undefined ? {} : { setDefaultTransport }) }), [actions, setDefaultTransport])}>
      {children}
    </GuardrailsFeedProvider>
  );
}

/** `render` with the page sources answered as `FeedHost` says, as the Workspace does for the detail pane. */
export function render(ui: ReactElement, options: { load?: readonly FetchedSource[]; setDefaultTransport?: SetDefaultTransport; actions?: PageActions } = {}): RenderResult {
  const wrap = (node: ReactElement) => <FeedHost {...(options.load === undefined ? {} : { load: options.load })} {...(options.setDefaultTransport === undefined ? {} : { setDefaultTransport: options.setDefaultTransport })} {...(options.actions === undefined ? {} : { actions: options.actions })}>{node}</FeedHost>;
  const result = renderBase(wrap(ui));
  return { ...result, rerender: (next) => result.rerender(wrap(next as ReactElement)) };
}
