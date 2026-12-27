import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { OwnedSessionDto } from '#dsl-components/shared.js';
import { AdoptDialog } from './AdoptDialog.js';
import type { AdoptTarget } from './AdoptDialog.js';

export interface AdoptApi {
  /** Opens the adoption dialog for a session (one at a time). */
  open: (target: AdoptTarget) => void;
}

// No provider (a bare component in a test): the adoption entry points render nothing, there is no dialog host to open.
const AdoptContext = createContext<AdoptApi | undefined>(undefined);

export function useAdopt(): AdoptApi | undefined {
  return useContext(AdoptContext);
}

/**
 * Hosts the adoption dialog for the whole workspace (research/adopt-external.md). It lives above the detail pane on purpose: while the user exits the process in
 * another terminal the session leaves the list, the detail (and its header) unmounts, and the dialog must keep waiting and then adopt.
 */
export function AdoptProvider({ onAdopted, children }: { onAdopted: (session: OwnedSessionDto) => void; children: ReactNode }) {
  const [target, setTarget] = useState<AdoptTarget | undefined>(undefined);
  const open = useCallback((next: AdoptTarget) => setTarget(next), []);
  const api = useMemo(() => ({ open }), [open]);
  return (
    <AdoptContext.Provider value={api}>
      {children}
      {target === undefined ? null : <AdoptDialog key={target.sessionId} target={target} onAdopted={onAdopted} onClose={() => setTarget(undefined)} />}
    </AdoptContext.Provider>
  );
}
