import { UrlParamContext } from '@wadeck-app/dsl-ui';
import { useCallback, useContext, useState } from 'react';

/** The address parameter of the Thread dialog: `thread=<transcript uuid of the message>`, next to `session=<id>` (a link reopens the dialog on that message). */
export const THREAD_PARAM = 'thread';

export interface ThreadParam {
  /** The message the address names (undefined: the dialog is closed). */
  id: string | undefined;
  open: (messageId: string) => void;
  /** Closes the dialog: the parameter is removed from the address. */
  close: () => void;
}

/**
 * The state of the Thread dialog, kept in the address like `session`, `mode` and `new` (the page's UrlParamService: a reload or a pasted link reopens it, Cancel removes it).
 * Without that service (a log mounted alone, in a test or a story) the state is local to the component: the page always has the service.
 */
export function useThreadParam(): ThreadParam {
  const service = useContext(UrlParamContext);
  const [local, setLocal] = useState<string | undefined>(undefined);
  const raw = service === null ? local : service.get(THREAD_PARAM);
  const id = raw === null || raw === undefined || raw === '' ? undefined : raw;
  const open = useCallback(
    (messageId: string) => {
      if (service === null) {
        setLocal(messageId);
      } else {
        service.set(THREAD_PARAM, messageId, { replace: true });
      }
    },
    [service],
  );
  const close = useCallback(() => {
    if (service === null) {
      setLocal(undefined);
    } else {
      service.set(THREAD_PARAM, null, { replace: true });
    }
  }, [service]);
  return { id, open, close };
}
