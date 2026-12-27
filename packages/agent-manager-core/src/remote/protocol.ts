import type { LivenessCheck, Session, StatusGroup } from '../registry/session.js';

/*
 * What the two CLI verbs `sessions list --json` and `reply --json` print and what the client of another machine reads (AGENT-87,
 * research/cross-machine-agents.md). The same file builds the allow manifest on both sides, so a peer older than the verbs is told apart from a peer that
 * does not allow them.
 */

/** Version of the list document. A client refuses a higher one with "update agent-manager here". */
export const SESSIONS_LIST_SCHEMA = 1;

/** The fields of the local table, nothing else: no transcript, no full path, no pid. */
export interface RemoteSessionRow {
  sessionId: string;
  name?: string;
  folder: string;
  status: string;
  statusGroup: StatusGroup;
  waitingFor?: string;
  /** Epoch ms of the last status change on the peer. */
  statusUpdatedAt?: number;
  alive: boolean;
  livenessCheck: LivenessCheck;
  livenessDetail?: string;
}

export interface SessionsListPayload {
  schema: number;
  agentManagerVersion: string;
  /** Epoch ms on the PEER clock. */
  generatedAt: number;
  sessions: RemoteSessionRow[];
  /** Registry files that could not be read on the peer (never dropped silently). */
  unreadable: number;
}

export function toRemoteRow(session: Session): RemoteSessionRow {
  return {
    sessionId: session.sessionId,
    ...(session.name === undefined ? {} : { name: session.name }),
    folder: session.folder,
    status: session.status,
    statusGroup: session.statusGroup,
    ...(session.waitingFor === undefined ? {} : { waitingFor: session.waitingFor }),
    ...(session.statusUpdatedAt === undefined ? {} : { statusUpdatedAt: session.statusUpdatedAt }),
    alive: session.alive,
    livenessCheck: session.livenessCheck,
    ...(session.livenessDetail === undefined ? {} : { livenessDetail: session.livenessDetail }),
  };
}

/** Why a document is not a list this build can read; `old` = the peer speaks a different schema. */
export class PayloadError extends Error {
  constructor(
    message: string,
    readonly old: boolean,
  ) {
    super(message);
    this.name = 'PayloadError';
  }
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.fromEntries(Object.entries(value)) : undefined;
}

function parseRow(value: unknown, index: number): RemoteSessionRow {
  const row = record(value);
  const bad = (what: string): PayloadError => new PayloadError(`sessions[${index}] has ${what}`, false);
  if (row === undefined) {
    throw bad('no object');
  }
  const text = (key: string): string | undefined => (typeof row[key] === 'string' ? row[key] : undefined);
  const sessionId = text('sessionId');
  const folder = text('folder');
  const status = text('status');
  if (sessionId === undefined || folder === undefined || status === undefined) {
    throw bad('no sessionId, folder or status');
  }
  const statusGroup = row['statusGroup'];
  if (statusGroup !== 'busy' && statusGroup !== 'idle' && statusGroup !== 'other') {
    throw bad(`a statusGroup that is not busy, idle or other (${JSON.stringify(statusGroup)})`);
  }
  const livenessCheck = row['livenessCheck'];
  if (livenessCheck !== 'pid-only' && livenessCheck !== 'proc-start' && livenessCheck !== 'unknown') {
    throw bad(`a livenessCheck that is not known (${JSON.stringify(livenessCheck)})`);
  }
  if (typeof row['alive'] !== 'boolean') {
    throw bad('no boolean alive');
  }
  const name = text('name');
  const waitingFor = text('waitingFor');
  const livenessDetail = text('livenessDetail');
  const updated = row['statusUpdatedAt'];
  return {
    sessionId,
    ...(name === undefined ? {} : { name }),
    folder,
    status,
    statusGroup,
    ...(waitingFor === undefined ? {} : { waitingFor }),
    ...(typeof updated === 'number' && Number.isFinite(updated) ? { statusUpdatedAt: updated } : {}),
    alive: row['alive'],
    livenessCheck,
    ...(livenessDetail === undefined ? {} : { livenessDetail }),
  };
}

/** The list document of a peer, validated. Throws a PayloadError that says what is wrong, never returns a half list. */
export function parseSessionsList(value: unknown): SessionsListPayload {
  const doc = record(value);
  if (doc === undefined) {
    throw new PayloadError('the answer is not a JSON object', false);
  }
  const schema = doc['schema'];
  if (typeof schema !== 'number') {
    throw new PayloadError('the answer has no schema number', true);
  }
  if (schema !== SESSIONS_LIST_SCHEMA) {
    throw new PayloadError(`the peer answers schema ${schema}, this build reads schema ${SESSIONS_LIST_SCHEMA}`, true);
  }
  const sessions = doc['sessions'];
  if (!Array.isArray(sessions)) {
    throw new PayloadError('the answer has no sessions array', false);
  }
  const generatedAt = doc['generatedAt'];
  const unreadable = doc['unreadable'];
  return {
    schema,
    agentManagerVersion: typeof doc['agentManagerVersion'] === 'string' ? doc['agentManagerVersion'] : 'unknown',
    generatedAt: typeof generatedAt === 'number' ? generatedAt : 0,
    sessions: sessions.map(parseRow),
    unreadable: typeof unreadable === 'number' ? unreadable : 0,
  };
}

/** What `agent-manager reply --json` prints: the delivery record, reduced to what the sender may show. */
export interface RemoteReplyPayload {
  schema: number;
  id: string;
  sessionId: string;
  state: 'queued' | 'sent';
  transportId: string;
  sentAt: number;
  duplicate: boolean;
  livenessWarning?: string;
}

export function parseReplyPayload(value: unknown): RemoteReplyPayload {
  const doc = record(value);
  if (doc === undefined || typeof doc['id'] !== 'string' || typeof doc['sessionId'] !== 'string' || typeof doc['transportId'] !== 'string') {
    throw new PayloadError('the answer is not a delivery record (no id, sessionId or transportId)', false);
  }
  const state = doc['state'];
  if (state !== 'queued' && state !== 'sent') {
    throw new PayloadError(`the answer has a state that is not queued or sent (${JSON.stringify(state)})`, false);
  }
  return {
    schema: typeof doc['schema'] === 'number' ? doc['schema'] : 1,
    id: doc['id'],
    sessionId: doc['sessionId'],
    state,
    transportId: doc['transportId'],
    sentAt: typeof doc['sentAt'] === 'number' ? doc['sentAt'] : 0,
    duplicate: doc['duplicate'] === true,
    ...(typeof doc['livenessWarning'] === 'string' ? { livenessWarning: doc['livenessWarning'] } : {}),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The allow manifest and the argv (one allow-list for both)
// ---------------------------------------------------------------------------------------------------------------------------------------------------

/** The program name as the peer is asked to run it. A command alias `<@agent-manager>` is NOT used: its grammar was read in help, never exercised. */
export const REMOTE_PROGRAM = 'agent-manager';

/** The exact command of each allowed entry (typed values in the manifest text, real values in the call). */
export const LIST_COMMAND: readonly string[] = [REMOTE_PROGRAM, 'sessions', 'list', '--json'];
export const VERSION_COMMAND: readonly string[] = [REMOTE_PROGRAM, '-v'];

/** The origin label sent with a reply: `remote-<this machine>`, a name-like token (a colon is not known to pass the typed `name`). */
export function originLabel(machineName: string): string {
  const slug = machineName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `remote-${slug === '' ? 'unknown' : slug}`;
}

export function replyCommand(sessionId: string, messageId: string, origin: string): string[] {
  return [REMOTE_PROGRAM, 'reply', '--json', '--session', sessionId, '--id', messageId, '--origin', origin];
}

export interface ManifestEntry {
  id: string;
  text: string;
  why: string;
  times?: number;
  /** The stdin rule of the entry: `chars` is an ARRAY of families (a whitelist; checked offline by `machine batch-allow --check`, 2026-12-24). */
  stdin?: { format: 'text'; chars: readonly ['utf8-text']; max: '64k' };
}

export interface RemoteManifest {
  v: 1;
  name: string;
  entries: ManifestEntry[];
}

export const MANIFEST_NAME = 'agent-manager remote';
export const MANIFEST_WHY = 'agent-manager: list and reply';
export const MANIFEST_TTL = '7d';

/** The ONE manifest per machine: the list, the reply (text on stdin, typed values) and the version. Generated by the same code on both sides. */
export function buildManifest(): RemoteManifest {
  return {
    v: 1,
    name: MANIFEST_NAME,
    entries: [
      { id: 'sessions-list', text: LIST_COMMAND.join(' '), why: 'list the agents (table fields only)' },
      {
        id: 'reply',
        text: `${REMOTE_PROGRAM} reply --json --session <s:uuid> --id <i:uuid> --origin <o:name>`,
        why: 'send a text message to one agent',
        stdin: { format: 'text', chars: ['utf8-text'], max: '64k' },
      },
      { id: 'version', text: VERSION_COMMAND.join(' '), why: 'tell an old install from a missing permission' },
    ],
  };
}

/** The shell line the user can run on this machine, to show or send the manifest to a peer. */
export function manifestCommandLine(peer: string, mode: 'check' | 'send'): string {
  const base = `agent-manager remote manifest | machine batch-allow ${peer} --manifest -`;
  return mode === 'check' ? `${base} --check` : `${base} --ttl ${MANIFEST_TTL} --why "${MANIFEST_WHY}"`;
}
