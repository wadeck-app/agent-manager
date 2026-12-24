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

/**
 * A remote agent as the Agents page keeps it inside its lists (Tree, Groups, Inbox): made by the page from the last peer list, NEVER sent by a server (phase 2a, AGENT-92).
 * A row that carries it is read-only on this machine: no pin, mark, group, seen marker, stop or log; the only write is the text reply (RemoteReplyBox).
 */
export interface RemoteAgentInfo {
  /** The row of the last list answer, as the server sent it (the original spelling of the machine and of the session id). */
  row: RemoteRowDto;
  /** The chip of its machine at that answer. */
  chip: { kind: PeerChipKind; text: string };
  /** Epoch ms (this machine's clock) of the answer the row comes from; absent when the machine never answered. */
  answeredAt?: number;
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

/** "5 s", "3 min", "2 h", "4 d": the age of a list. */
export function ageText(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 90) {
    return `${s} s`;
  }
  if (s < 90 * 60) {
    return `${Math.round(s / 60)} min`;
  }
  return s < 36 * 3600 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} d`;
}


/** A page read of GET /remote/peers: the list, or a failure served as data. */
export type RemotePeersResponse = RemotePeersOk | { ok: false; errorText?: string; message?: string; hint?: string };
