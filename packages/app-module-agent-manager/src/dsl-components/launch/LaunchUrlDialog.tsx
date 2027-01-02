import { UrlParamContext, useUrlParam } from '@wadeck-app/dsl-ui';
import { useCallback, useContext } from 'react';
import { closeLaunchUrl, launchUrlOpen } from '../logic/urls/launchUrl.js';
import type { ApiError, OwnedSessionDto } from '../shared.js';
import { NewSessionDialog } from './NewSessionDialog.js';

export interface LaunchUrlDialogProps {
  ownedError: ApiError | null;
  ownedErrorText: string;
  onLaunched: (session: OwnedSessionDto) => void;
}

/** The New session dialog while the address says so (?new=1, with its values: logic/urls/launchUrl.ts): a reload or a pasted link reopens it, closing removes its parameters. */
export function LaunchUrlDialog({ ownedError, ownedErrorText, onLaunched }: LaunchUrlDialogProps) {
  const urlService = useContext(UrlParamContext);
  const [newParam] = useUrlParam('new');
  const close = useCallback(() => {
    if (urlService !== null) {
      closeLaunchUrl(urlService);
    }
  }, [urlService]);
  return launchUrlOpen(newParam) ? <NewSessionDialog ownedError={ownedError} ownedErrorText={ownedErrorText} onClose={close} onLaunched={onLaunched} /> : null;
}
