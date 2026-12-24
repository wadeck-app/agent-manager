import { useCallback, useEffect, useRef, useState } from 'react';
import type { RemotePeersOk, RemotePeersResponse } from '@/commons/remote.js';
import { failureText, runAction } from '../data/http.js';
import { useFeedActions, type FeedActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { pollDelay } from './remoteModel.js';

export interface RemotePeersState {
  /** The last good answer: it stays on screen while a later read fails (never blanked). */
  list: RemotePeersOk | undefined;
  /** Epoch ms (this machine) at which `list` arrived: the ages count from it. */
  receivedAt: number;
  /** Why the last read failed, with what to do; empty when it worked. */
  error: string;
  loading: boolean;
}

/**
 * The peers of the page: GET /remote/peers (page action `readRemotePeers`) at mount, then again every few seconds while a peer is being checked and every 30 s after. Nothing is asked
 * while the page is hidden, and nothing runs when the page is closed: the list is never pushed (design). A read starts the refresh on the server; it never waits for a peer.
 */
export function useRemotePeers(wired?: FeedActions): RemotePeersState & { refreshNow: () => void } {
  // The Workspace sits ABOVE the feed provider (it renders it), so it passes the wired actions itself; a component below the provider reads them from it.
  const fromFeed = useFeedActions();
  const actions = wired ?? fromFeed;
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const [state, setState] = useState<RemotePeersState>({ list: undefined, receivedAt: 0, error: '', loading: true });
  const [kick, setKick] = useState(0);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let latest: RemotePeersOk | undefined;
    const tick = async (): Promise<void> => {
      if (document.visibilityState !== 'hidden') {
        const result = await runAction<RemotePeersResponse>(() => actionsRef.current.readRemotePeers());
        if (!alive) {
          return;
        }
        if (result.ok && result.value.ok) {
          latest = result.value;
          setState({ list: result.value, receivedAt: Date.now(), error: '', loading: false });
        } else {
          const text = result.ok ? failureText(result.value, 200) : result.text;
          setState((before) => ({ ...before, error: text, loading: false }));
        }
      }
      timer = setTimeout(() => void tick(), pollDelay(latest));
    };
    void tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [kick]);
  const refreshNow = useCallback(() => setKick((value) => value + 1), []);
  return { ...state, refreshNow };
}
