import { getErrorMessage } from '../util/errors.js';
import type { RemoteSessionRow } from './protocol.js';
import { RemoteError } from './remoteTransport.js';
import type { RemoteErrorCode, RemoteTransport } from './remoteTransport.js';

/** At most one call to a peer per this long, whatever the callers do (T-37 e). */
export const MIN_PEER_INTERVAL_MS = 30_000;

export interface PeerFailure {
  code: RemoteErrorCode | 'unexpected';
  message: string;
  fix: string;
  /** Epoch ms (this machine) of the failed attempt. */
  at: number;
}

/** What the UI shows of one peer. Rows of a failed peer stay (the last answer) and are marked `stale`, never silently removed (P-2). */
export interface PeerSnapshot {
  peer: string;
  /** `never`: no attempt yet. */
  state: 'never' | 'ok' | 'failed';
  sessions: RemoteSessionRow[];
  /** Epoch ms (this machine) of the last SUCCESSFUL answer. */
  fetchedAt?: number;
  agentManagerVersion?: string;
  unreadable: number;
  /** The last attempt failed and there are rows from an earlier one. */
  stale: boolean;
  failure?: PeerFailure;
  refreshing: boolean;
}

interface PeerState {
  snapshot: PeerSnapshot;
  nextAt: number;
  inFlight?: Promise<PeerSnapshot>;
}

export interface PeerCache {
  /**
   * The snapshot, refreshed first when the last attempt (success or failure) is older than the minimum interval. One call in flight per peer: concurrent
   * callers share it. Never throws: a failure is in the snapshot.
   */
  refresh(peer: string): Promise<PeerSnapshot>;
  /** The snapshot without any call. */
  peek(peer: string): PeerSnapshot;
  /** An explicit user action (wake, ask for the set) lifts the minimum interval for the next refresh. */
  invalidate(peer: string): void;
  /** Overrides the failure shown (a failed send: the chip says why). */
  noteFailure(peer: string, error: unknown): void;
}

export interface PeerCacheOptions {
  transport: Pick<RemoteTransport, 'list'>;
  clock?: () => number;
  minIntervalMs?: number;
}

function failureOf(error: unknown, at: number): PeerFailure {
  if (error instanceof RemoteError) {
    return { code: error.code, message: getErrorMessage(error), fix: error.fix, at };
  }
  return { code: 'unexpected', message: getErrorMessage(error), fix: 'retry; if it repeats, this is a bug of agent-manager, please report it', at };
}

export function createPeerCache(options: PeerCacheOptions): PeerCache {
  const clock = options.clock ?? Date.now;
  const minInterval = Math.max(options.minIntervalMs ?? MIN_PEER_INTERVAL_MS, MIN_PEER_INTERVAL_MS);
  const peers = new Map<string, PeerState>();

  function stateOf(peer: string): PeerState {
    let state = peers.get(peer);
    if (state === undefined) {
      state = { snapshot: { peer, state: 'never', sessions: [], unreadable: 0, stale: false, refreshing: false }, nextAt: 0 };
      peers.set(peer, state);
    }
    return state;
  }

  function refresh(peer: string): Promise<PeerSnapshot> {
    const state = stateOf(peer);
    if (state.inFlight !== undefined) {
      return state.inFlight;
    }
    if (clock() < state.nextAt) {
      return Promise.resolve(state.snapshot);
    }
    state.snapshot = { ...state.snapshot, refreshing: true };
    const attempt = (async (): Promise<PeerSnapshot> => {
      try {
        const payload = await options.transport.list(peer);
        const now = clock();
        state.snapshot = { peer, state: 'ok', sessions: payload.sessions, fetchedAt: now, agentManagerVersion: payload.agentManagerVersion, unreadable: payload.unreadable, stale: false, refreshing: false };
      } catch (error) {
        const hasRows = state.snapshot.fetchedAt !== undefined;
        state.snapshot = { ...state.snapshot, state: 'failed', stale: hasRows, failure: failureOf(error, clock()), refreshing: false };
      } finally {
        // The interval counts from the END of the attempt: a slow peer is not called again at once.
        state.nextAt = clock() + minInterval;
        delete state.inFlight;
      }
      return state.snapshot;
    })();
    state.inFlight = attempt;
    return attempt;
  }

  return {
    refresh,
    peek: (peer) => stateOf(peer).snapshot,
    invalidate: (peer) => {
      stateOf(peer).nextAt = 0;
    },
    noteFailure: (peer, error) => {
      const state = stateOf(peer);
      state.snapshot = { ...state.snapshot, state: 'failed', stale: state.snapshot.fetchedAt !== undefined, failure: failureOf(error, clock()) };
    },
  };
}
