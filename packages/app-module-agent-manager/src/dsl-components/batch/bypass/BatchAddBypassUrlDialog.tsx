import { UrlParamContext } from '@wadeck-app/dsl-ui';
import { useCallback, useContext, useMemo } from 'react';
import type { AgentRow } from '#dsl-components/data/types.js';
import { BYPASS_PARAM, closeBypassUrl, readBypassUrl, syncBypassUrl, type BypassChoice } from '#dsl-components/logic/urls/bypassUrl.js';
import { BatchAddBypassDialog } from './BatchAddBypassDialog.js';

export interface BatchAddBypassUrlDialogProps {
  /** Every session of the page (the address names sessions by a short id). */
  rows: readonly AgentRow[];
  /** The page has not got its sessions yet: the link is resolved once it has, never against an empty list. */
  loading: boolean;
}

/**
 * The batch Add bypass dialog while the address says so (`?bypass=<short ids>`, with `bcat` and `bdur`: logic/urls/bypassUrl.ts): a reload, Back/Forward or a pasted link reopens it
 * with the sessions, categories and duration. Cancel, Escape and a finished batch remove the parameters. The dialog is open for the sessions of the address even when the page has
 * no selection (after a reload there is none).
 */
export function BatchAddBypassUrlDialog({ rows, loading }: BatchAddBypassUrlDialogProps) {
  const service = useContext(UrlParamContext);
  if (service === null) {
    throw new Error('The batch Add bypass dialog keeps its state in the address and needs UrlParamContext (the page must be inside the RouterProvider of the shell).');
  }
  const raw = service.get(BYPASS_PARAM.open);
  const open = raw !== null && raw !== '';
  const url = useMemo(() => readBypassUrl((key) => service.get(key), rows), [service, rows]);
  const close = useCallback(() => closeBypassUrl(service), [service]);
  // The service of the host is a new object with every address: it is read through the callback, which only runs on a change of the choices.
  const onChoice = useCallback((choice: BypassChoice) => syncBypassUrl(service, choice), [service]);
  if (!open || loading) {
    return null;
  }
  return <BatchAddBypassDialog rows={url.rows} onClose={close} initial={{ categories: url.categories, mode: url.mode }} notes={url.problems} onChoice={onChoice} />;
}
