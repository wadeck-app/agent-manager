import { useEffect, useMemo, useRef } from 'react';
import { useGuardrailsFeed, type ModelsSourceValue } from '../detail/permissions/GuardrailsFeedContext.js';
import type { ModelsState } from '../logic/forms/modelChoices.js';
import { failureText } from './http.js';

/** The state of one answer of the `models` source; an answer that is not ok carries `errorText` (the route's failure served as data, `inlineErrors`). */
function stateOf(answer: ModelsSourceValue): ModelsState {
  if (!answer.ok) {
    const text = failureText(answer, 200);
    return answer.error?.code === 'daemon-not-running' ? { status: 'failed', text, daemonDown: true } : { status: 'failed', text };
  }
  return { status: 'ready', choices: answer.choices, note: answer.note };
}

/**
 * The older versions valid for the provider of the daemon: the page source `models` (GET /models, read at mount of the page, nothing here requests). A dialog that
 * mounts while the last answer is a failure asks again (the daemon may have started since); a good answer is kept as is, the versions do not change meanwhile.
 */
export function useModels(): ModelsState {
  const { models, refresh } = useGuardrailsFeed();
  const failedAtMount = useRef(models !== undefined && !models.ok);
  useEffect(() => {
    if (failedAtMount.current) {
      refresh('models');
    }
    // Once per mount of the consumer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return useMemo(() => (models === undefined ? { status: 'loading' } : stateOf(models)), [models]);
}
