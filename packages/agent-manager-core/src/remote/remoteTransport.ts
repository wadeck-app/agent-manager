import type { RemoteReplyPayload, SessionsListPayload } from './protocol.js';

/**
 * How the agents of ANOTHER machine are listed and messaged. The only implementation is `machine run` (machineRun.ts); when MACH-171 ships, a new
 * implementation replaces it and nothing above changes (research/cross-machine-agents.md, Does MACH-171 cover it?).
 */
export interface RemoteTransport {
  /** Background-safe: never wakes the peer, never holds a request for its owner. */
  list(peer: string): Promise<SessionsListPayload>;
  /** User-initiated: may wake a sleeper (`wake`), may wait for the owner a little. Same `messageId` on a retry: the peer never sends twice. */
  reply(peer: string, request: RemoteReplyRequest): Promise<RemoteReplyPayload>;
  /** Wakes a peer now (an explicit click). */
  wake(peer: string): Promise<void>;
  /** Sends the allow manifest (`machine batch-allow`): grants nothing, asks the owner of the peer once. An explicit click only. */
  askForSet(peer: string): Promise<AskForSetResult>;
}

/** What the peer answered to the manifest: `machine` exits 0 when the target answered (that does NOT mean allowed); the text is its own summary. */
export interface AskForSetResult {
  summary: string;
}

export interface RemoteReplyRequest {
  sessionId: string;
  messageId: string;
  /** Label of the sender, see originLabel(). It is a label only: the peer takes the identity from the signed request. */
  origin: string;
  text: string;
  /** The user clicked send: the call may wake a sleeping peer. Default false. */
  allowWake?: boolean;
}

export type RemoteErrorCode =
  /** The peer cannot be reached (offline or asleep); `--no-wake` was used or no Wake-on-LAN is configured. */
  | 'unreachable'
  /** The peer reached, but no signed entry allows the command. */
  | 'not-allowed'
  /** The peer owner refused the held request. */
  | 'denied'
  /** The peer runs an agent-manager (or machine) that lacks the verb or the feature. */
  | 'old-version'
  | 'timeout'
  | 'unknown-machine'
  /** The machine program is missing here. */
  | 'machine-missing'
  /** The peer ran the command and it failed (its own message). */
  | 'remote-failed'
  /** The answer is not what the verb prints. */
  | 'bad-answer'
  /** Refused here before anything was sent. */
  | 'invalid-request';

/** Every failure says what happened and the exact fix (P-2). */
export class RemoteError extends Error {
  constructor(
    readonly code: RemoteErrorCode,
    message: string,
    readonly fix: string,
  ) {
    super(message);
    this.name = 'RemoteError';
  }
}
