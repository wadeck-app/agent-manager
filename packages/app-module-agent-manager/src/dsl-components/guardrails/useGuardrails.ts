import { useCallback, useEffect, useRef, useState } from 'react';
import { ActionNotWiredError, runAction } from '../data/http.js';
import type { ActionRunner } from '../detail/permissions/GuardrailsFeedContext.js';
import type { DenialsDto } from '../shared.js';

export interface Loaded<T> {
  /** The last answer (kept while a refresh runs or fails: a failed poll never blanks what is on screen). */
  value: T | undefined;
  /** Why the last request failed, empty when it worked. */
  error: string;
  loading: boolean;
}

export interface DenialFilter {
  day: string;
  category: string;
  session: string;
  limit: number;
}

export interface DenialsLoaded extends Loaded<DenialsDto> {
  reload: () => void;
  /** Why the command texts (PIN) could not be fetched; the list below it then has none. Empty when it worked or was not asked. */
  commandsError: string;
}

/** The runners of the page's `$queries` that read the denial timeline (guardrails-page.yaml): the list, and the list with the command texts (PIN). */
export interface DenialReads {
  readDenials: ActionRunner<DenialFilter>;
  readDenialsCommands: ActionRunner<DenialFilter>;
}

/** A reader the page did not pass: rejects with how to wire it (shown as the error of the section, never an empty list). */
function notWired(name: keyof DenialReads): ActionRunner<DenialFilter> {
  return () => Promise.reject(new ActionNotWiredError(`This page does not run $queries.${name}: declare it under $queries and pass \`${name}: $ctx.${name}\` to agent-manager:GuardrailsPage (see guardrails-page.yaml).`));
}

/**
 * The denial timeline for a filter, requested when the filter changes and on `reload` (no polling: a PIN dialog must never open by itself). With
 * `wantCommands` it asks the PIN-protected route; when that fails (PIN cancelled, no PIN set) the reason is `commandsError` and the list is fetched
 * without the texts, and the PIN is not asked again until the user turns the option off and on.
 */
export function useDenials(filter: DenialFilter, wantCommands: boolean, reads: Partial<DenialReads>): DenialsLoaded {
  const [state, setState] = useState<Loaded<DenialsDto>>({ value: undefined, error: '', loading: true });
  const [commandsError, setCommandsError] = useState('');
  const [tick, setTick] = useState(0);
  const gaveUp = useRef(false);
  useEffect(() => {
    if (!wantCommands) {
      gaveUp.current = false;
      setCommandsError('');
    }
  }, [wantCommands]);
  // The page's runners (refs: the runner may change identity per render without re-reading).
  const readsRef = useRef(reads);
  readsRef.current = reads;
  const { day, category, session, limit } = filter;
  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true }));
    void (async () => {
      let result;
      if (wantCommands && !gaveUp.current) {
        result = await runAction<DenialsDto>(() => (readsRef.current.readDenialsCommands ?? notWired('readDenialsCommands'))({ day, category, session, limit }));
        if (!result.ok && !controller.signal.aborted) {
          gaveUp.current = true;
          setCommandsError(result.text);
          result = undefined;
        }
      }
      result ??= await runAction<DenialsDto>(() => (readsRef.current.readDenials ?? notWired('readDenials'))({ day, category, session, limit }));
      if (controller.signal.aborted) {
        return;
      }
      const done = result;
      setState((previous) => (done.ok ? { value: done.value, error: '', loading: false } : { value: previous.value, error: done.text, loading: false }));
    })();
    return () => controller.abort();
  }, [day, category, session, limit, wantCommands, tick]);
  const reload = useCallback(() => setTick((value) => value + 1), []);
  return { ...state, reload, commandsError };
}
