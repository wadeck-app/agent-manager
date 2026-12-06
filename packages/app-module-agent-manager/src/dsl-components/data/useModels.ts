import { useEffect, useState } from 'react';
import type { ModelsResponse } from '../shared.js';
import type { ModelsState } from '../logic/modelChoices.js';
import { failureText, requestJson } from './http.js';

/** Asks the daemon (through GET /models) for the older versions valid for its provider, once per mount of the dialog. */
export function useModels(): ModelsState {
  const [state, setState] = useState<ModelsState>({ status: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    void requestJson<ModelsResponse>('/models', { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) {
        return;
      }
      if (!result.ok) {
        setState({ status: 'failed', text: result.text });
      } else if (!result.value.ok) {
        setState({ status: 'failed', text: failureText(result.value, 200) });
      } else {
        setState({ status: 'ready', choices: result.value.choices, note: result.value.note });
      }
    });
    return () => controller.abort();
  }, []);
  return state;
}
