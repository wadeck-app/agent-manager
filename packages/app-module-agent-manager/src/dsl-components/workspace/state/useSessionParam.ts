import { UrlParamContext } from '@wadeck-app/dsl-ui';
import { useCallback, useContext } from 'react';
import { THREAD_PARAM } from '#dsl-components/detail/log/thread/useThreadParam.js';

/**
 * The selected session of the address (`?session=`) and its setter. A thread link (`?thread=<message id>`) belongs to one session: every change of the selection drops it
 * in the SAME update (`remove`), as it would name a message of another log. The page needs the URL service (the shell gives it).
 */
export function useSessionParam(): [string | null, (id: string) => void] {
  const service = useContext(UrlParamContext);
  if (service === null) {
    throw new Error('The Agents page keeps the selected session in the address and needs UrlParamContext (the page must be inside the RouterProvider of the shell).');
  }
  const set = useCallback((id: string) => service.set('session', id, { replace: true, remove: [THREAD_PARAM] }), [service]);
  return [service.get('session'), set];
}
