import type { AgentState } from './api.js';

/*
 * The agents of the other machines (AGENT-87, T-37, research/cross-machine-agents.md). Phase 1: list and a text reply.
 * The remote id of an agent is `<peer>:<sessionId>`; its displayed name is `<peer>/<agent>` (never a local agent).
 */

/** What the chip next to a machine name says. `not-checked`: no call yet (the first one is on its way or no page asked). */
export type PeerChipKind = 'ok' | 'checking' | 'offline' | 'not-allowed' | 'old-version' | 'error';

export interface RemoteRowDto {
  /** `<peer>:<sessionId>`: the key of pins, marks and groups for a remote agent. */
  key: string;
  peer: string;
  sessionId: string;
  /** The agent part only (the session name, else its folder). */
  agent: string;
  /** `<peer>/<agent>`. */
  name: string;
  folder: string;
  state: AgentState;
  status: string;
  waitingFor?: string;
  statusUpdatedAt?: number;
  alive: boolean;
  /** `proc-start` is proved on the peer; anything else is shown as not proved. */
  livenessProved: boolean;
  livenessDetail?: string;
  /** The row is the last answer of a peer that cannot be reached now: greyed, never removed. */
  stale: boolean;
}

export interface PeerFailureDto {
  code: string;
  message: string;
  /** The exact fix. */
  hint: string;
}

export interface RemotePeerDto {
  peer: string;
  chip: { kind: PeerChipKind; text: string };
  /** Age of the rows in ms (this machine's clock); absent when the peer never answered. */
  ageMs?: number;
  stale: boolean;
  refreshing: boolean;
  agentManagerVersion?: string;
  failure?: PeerFailureDto;
  rows: RemoteRowDto[];
  /** The buttons that make sense now. */
  actions: { wake: boolean; askForSet: boolean };
  /** What to run by hand: check the manifest offline, then send it. */
  manifestCheckCommand: string;
  manifestSendCommand: string;
}

export interface RemotePeersOk {
  ok: true;
  /** False when `remote-peers.json` does not exist: no peer is configured (the hint says how). */
  configured: boolean;
  file: string;
  hint: string;
  peers: RemotePeerDto[];
  generatedAt: string;
}

export interface RemoteReplyRequest {
  text: string;
  /** A UUID made by the page for this message; the SAME one on a retry (the peer never sends twice). */
  messageId: string;
}

export interface RemoteReplyOk {
  ok: true;
  peer: string;
  sessionId: string;
  messageId: string;
  /** What is known: handed to the peer, never `confirmed` on this machine's evidence. */
  state: 'sent' | 'queued';
  transportId: string;
  duplicate: boolean;
  /** One line for the UI: `Sent to <peer> (not confirmed ...)`. */
  text: string;
}

export interface RemoteAskOk {
  ok: true;
  peer: string;
  /** The summary the machine CLI printed (the peer answered; that does NOT mean the owner allowed it). */
  summary: string;
  text: string;
}

export interface RemoteManifestOk {
  ok: true;
  peer: string;
  manifest: unknown;
  checkCommand: string;
  sendCommand: string;
}
