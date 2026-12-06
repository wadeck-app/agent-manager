import { readFile, stat } from 'node:fs/promises';
import { toolName } from '@wadeck-app/agent-manager-core/launch';
import { join } from 'node:path';
import { defaultConfigDir, getErrorMessage, resolveSessionsDir, type RegistryResult, type Session } from '@wadeck-app/agent-manager-core';
import {
  DEFAULT_REPLY_CONFIG,
  DELIVERED_AS_TEXT,
  MAX_TEXT_CHARS,
  MAX_UPLOAD_BYTES,
  OutcomeUnknownError,
  ReplyError,
  SAFE_ID,
  createReplyService,
  readAudit,
  implementedTransports,
  readTransportsConfig,
  setDefaultTransport,
  setSessionTransport,
  type AuditRecord,
  type DeliveryRecord,
  type DeliveryStatus,
  type HcApproval,
  type ReplyMarkerMode,
  type ReplyService,
  type ReplyTranscriptEntry,
  type ReplyTransport,
} from '@wadeck-app/agent-manager-core/reply';
import { readTail, resolveProjectsDir, transcriptPath, type Entry } from '@wadeck-app/agent-manager-core/transcript';
import type { BatchRecipientResult, BatchRecipientState, BatchReplyOk, DeliveryStateName, DeliveryUi, ReplyDefaultTransportSetOk, ReplyMarkerDto, ReplyMessageDto, ReplyOk, ReplyRequest, ReplyResponse, ReplyStatusLimits, ReplyStatusOk, ReplyTransportSetOk, TransportStatusDto } from '../commons/api.js';
import { BATCH_CONCURRENCY, MAX_BATCH_RECIPIENTS } from '../commons/batch.js';
import { SESSION_ID_PATTERN } from './userState.js';
import { CodedRequestError, fail, shaped } from './apiError.js';
import { mapLimit } from './mapLimit.js';
import type { DaemonApi } from './daemon/daemonApi.js';
import { ownedDeliveryStatus } from './daemon/ownedDelivery.js';
import { sessionFromOwned } from './daemon/ownedJoin.js';
import type { OwnedSource } from './daemon/ownedSource.js';
import { OWNED_TRANSPORT_ID, createOwnedTransport } from './daemon/ownedTransport.js';
import type { GuardrailsOptions } from './guardrailsRoutes.js';
import { findSession } from './sessionLookup.js';
import type { RouteAnswer, RouteKit } from './routeKit.js';
import { RequestError, ok, queryValue } from './routeKit.js';
import { readRegistry } from './registryRead.js';

/** What a test (or a future caller) can replace; app-core calls the module with the context only. */
export interface ModuleOptions {
  /**
   * The transports the module offers. Default: the implemented ones (socket, hc) plus `owned` (see below). A list given here is used as it is, plus `owned`
   * only when `daemon` is given too (a test that lists its transports does not get one it did not ask for).
   */
  transports?: readonly ReplyTransport[];
  /** The client of the agent-manager daemon (owned sessions). Default: found like the CLI does (config folder, config.port, health_token). Tests give their own. */
  daemon?: DaemonApi;
  /** The installed version, to compare with the one the daemon runs. Default: the version stamped in the manifest.json next to this module's api-backend/ folder. Tests give one. */
  installedVersion?: () => string;
  /** Where the Guardrails page reads (home folder, journal budget). Default: the user home. Tests give a temp folder. */
  guardrails?: GuardrailsOptions;
  /** The approval of permission dialogs through herdr-core (`hc keys`). Default: the real hc, the audit in the config folder. Tests give one backed by a fake. */
  hcApproval?: HcApproval;
}

/** Images of one reply. */
const MAX_IMAGES = 4;
/** App-core refuses a JSON body above this (decision 32): base64 adds a third, which is why one image is capped at MAX_UPLOAD_BYTES decoded. */
const MAX_BODY_BYTES = 1024 * 1024;
/** Replies listed by the status route. */
const STATUS_MESSAGES = 10;
/** How far back the status route looks for replies (the audit is read by day). */
const STATUS_WINDOW_MS = 24 * 60 * 60 * 1000;
/** Bytes of the end of the transcript read to confirm deliveries. */
const CONFIRM_TAIL_BYTES = 256 * 1024;
const BODY_FIELDS = ['text', 'images', 'priority', 'confirmNow', 'messageId'] as const;

export const REPLY_LIMITS: ReplyStatusLimits = { maxTextChars: MAX_TEXT_CHARS, maxImages: MAX_IMAGES, maxImageBytes: MAX_UPLOAD_BYTES, maxBodyBytes: MAX_BODY_BYTES };

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The request body
// ---------------------------------------------------------------------------------------------------------------------------------------------------

const bad = (message: string, hint: string): never => {
  throw new CodedRequestError(400, 'bad-request', message, hint);
};

/** The body of the transport routes: {"transportId": "<id>"}; null clears the override of a session (`allowNull`). */
function parseTransportBody(body: unknown, allowNull: boolean): string | null {
  const example = allowNull ? '{"transportId": "hc"} or {"transportId": null} to follow the default again' : '{"transportId": "hc"}';
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return bad('The body must be a JSON object', `Send ${example} with Content-Type: application/json.`);
  }
  const extra = Object.keys(body).filter((key) => key !== 'transportId');
  if (extra.length > 0) {
    bad(`Unknown field(s) in the body: ${extra.map((key) => `'${key.slice(0, 40)}'`).join(', ')}`, `The only field is transportId, e.g. ${example}.`);
  }
  const transportId: unknown = Reflect.get(body, 'transportId');
  if (transportId === null && allowNull) {
    return null;
  }
  if (typeof transportId !== 'string' || transportId === '') {
    return bad(`'transportId' must be a transport id (a non-empty string)${allowNull ? ' or null' : ''}, got ${transportId === undefined ? 'nothing' : JSON.stringify(transportId)?.slice(0, 40)}`, `Send ${example}; GET /sessions/:sessionId/reply/status lists the ids.`);
  }
  return transportId;
}

function parseBody(body: unknown): ReplyRequest {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return bad('The body must be a JSON object', `Send {"text": "..."} with Content-Type: application/json (optional: images, priority, confirmNow, messageId).`);
  }
  const extra = Object.keys(body).filter((key) => !(BODY_FIELDS as readonly string[]).includes(key));
  if (extra.length > 0) {
    const transportHint = extra.some((key) => key.toLowerCase().includes('transport')) ? ' A reply has no transport field: the transport is chosen in transports.json with PUT /sessions/:sessionId/reply/transport or PUT /reply/transport/default (or: agent-manager transport set).' : '';
    bad(`Unknown field(s) in the body: ${extra.map((key) => `'${key.slice(0, 40)}'`).join(', ')}`, `The fields are ${BODY_FIELDS.join(', ')}.${transportHint}`);
  }
  const text: unknown = Reflect.get(body, 'text');
  if (typeof text !== 'string') {
    bad(`'text' must be a string, got ${text === undefined ? 'nothing' : typeof text}`, `Send {"text": "..."}; it may be empty when an image is attached.`);
  }
  const request: ReplyRequest = { text: text as string };
  const images: unknown = Reflect.get(body, 'images');
  if (images !== undefined) {
    if (!Array.isArray(images) || images.length > MAX_IMAGES) {
      bad(`'images' must be an array of at most ${MAX_IMAGES} images`, `Each image is {"name": "...", "mime": "image/png", "dataBase64": "..."}.`);
    }
    request.images = (images as unknown[]).map((image, index) => {
      if (image === null || typeof image !== 'object' || Array.isArray(image)) {
        return bad(`images[${index}] must be an object`, `Each image is {"name": "...", "mime": "image/png", "dataBase64": "..."}.`);
      }
      const name: unknown = Reflect.get(image, 'name');
      const mime: unknown = Reflect.get(image, 'mime');
      const data: unknown = Reflect.get(image, 'dataBase64');
      if (typeof name !== 'string' || name.length > 200 || typeof mime !== 'string' || typeof data !== 'string') {
        return bad(`images[${index}] needs the text fields name (at most 200 characters), mime and dataBase64`, `Each image is {"name": "...", "mime": "image/png", "dataBase64": "..."}.`);
      }
      return { name, mime, dataBase64: data };
    });
  }
  const priority: unknown = Reflect.get(body, 'priority');
  if (priority !== undefined) {
    if (priority !== 'next' && priority !== 'now') {
      bad(`'priority' must be "next" or "now", got ${JSON.stringify(priority)?.slice(0, 40)}`, `Use "next" (default); "now" aborts the running tool call and needs confirmNow: true.`);
    }
    request.priority = priority as 'next' | 'now';
  }
  const confirmNow: unknown = Reflect.get(body, 'confirmNow');
  if (confirmNow !== undefined) {
    if (typeof confirmNow !== 'boolean') {
      bad(`'confirmNow' must be true or false`, `Send true only after the user confirmed that the running tool call may be aborted.`);
    }
    request.confirmNow = confirmNow as boolean;
  }
  const messageId: unknown = Reflect.get(body, 'messageId');
  if (messageId !== undefined) {
    if (typeof messageId !== 'string') {
      bad(`'messageId' must be a string`, `Use letters, digits, '_' and '-' (up to 128), or leave it out.`);
    }
    request.messageId = messageId as string;
  }
  return request;
}

const BATCH_FIELDS = ['ids', 'text', 'requestId'] as const;
/** The longest request id: the id of a recipient is "<requestId>-<its whole session id>" (36 characters) and an id is at most 128 characters. */
const MAX_REQUEST_ID = 64;

interface BatchRequest {
  ids: string[];
  text: string;
  requestId?: string;
}

/** The body of POST /sessions/batch/reply, checked as a whole before anything is sent: a bad request sends nothing to anybody. */
export function parseBatchBody(body: unknown): BatchRequest {
  const example = '{"ids": ["<sessionId>", ...], "text": "...", "requestId": "optional-id-for-a-safe-retry"}';
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return bad('The body must be a JSON object', `Send ${example} with Content-Type: application/json.`);
  }
  const extra = Object.keys(body).filter((key) => !(BATCH_FIELDS as readonly string[]).includes(key));
  if (extra.length > 0) {
    bad(`Unknown field(s) in the body: ${extra.map((key) => `'${key.slice(0, 40)}'`).join(', ')}`, `The fields are ${BATCH_FIELDS.join(', ')}: a batch sends one text, with no image.`);
  }
  const ids: unknown = Reflect.get(body, 'ids');
  if (!Array.isArray(ids)) {
    bad("'ids' must be a list of session ids", `Send ${example}.`);
  }
  const list = ids as unknown[];
  if (list.length === 0) {
    bad("'ids' needs at least one session id", 'Select the sessions to message, then send again.');
  }
  if (list.length > MAX_BATCH_RECIPIENTS) {
    bad(`A batch has at most ${MAX_BATCH_RECIPIENTS} recipients, got ${list.length}`, `Send the batch in parts of ${MAX_BATCH_RECIPIENTS} or fewer.`);
  }
  const seen = new Set<string>();
  for (const id of list) {
    if (typeof id !== 'string' || !SESSION_ID_PATTERN.test(id)) {
      bad(`'${String(id).slice(0, 80)}' is not a session id`, 'Use the sessionId of GET /sessions (8-4-4-4-12 hexadecimal characters).');
    }
    const key = (id as string).toLowerCase();
    if (seen.has(key)) {
      bad(`The session ${key} is listed twice`, 'List each recipient once: a message is never sent twice to the same session by one batch.');
    }
    seen.add(key);
  }
  const text: unknown = Reflect.get(body, 'text');
  if (typeof text !== 'string') {
    bad(`'text' must be a string, got ${text === undefined ? 'nothing' : typeof text}`, `Send ${example}.`);
  }
  if ((text as string).trim() === '') {
    bad('The text must not be empty', 'Write the message to send to every recipient.');
  }
  const request: BatchRequest = { ids: list as string[], text: text as string };
  const requestId: unknown = Reflect.get(body, 'requestId');
  if (requestId !== undefined) {
    if (typeof requestId !== 'string' || !SAFE_ID.test(requestId) || requestId.length > MAX_REQUEST_ID) {
      bad(`'requestId' must be 1 to ${MAX_REQUEST_ID} letters, digits, '_' or '-', got ${JSON.stringify(requestId)?.slice(0, 40)}`, 'Use the same requestId to retry a batch safely: a recipient that already got it is not messaged again.');
    }
    request.requestId = requestId as string;
  }
  return request;
}

/** The codes the reply service itself audits as "refused" (nothing was sent), whatever their HTTP status. */
const REFUSED_CODES = ['transport-unavailable', 'rate-limited', 'unknown-session', 'session-dead'];

/** "message. hint" of a failed answer, each sentence once. */
function failureReason(body: unknown): string {
  const detail = (body as { error?: { message?: unknown; hint?: unknown } }).error;
  const text = detail?.message;
  const message = typeof text === 'string' ? text : 'The send failed without a message.';
  const hint = typeof detail?.hint === 'string' ? detail.hint : '';
  return hint === '' || message.includes(hint) ? message : `${message.replace(/\.$/, '')}. ${hint}`;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// States
// ---------------------------------------------------------------------------------------------------------------------------------------------------

/** What the composer shows for a delivery state. 'unconfirmed' and 'expired' show as failed: the raw state and its hint stay in the answer. */
export function deliveryUiOf(state: DeliveryStateName | 'failed'): DeliveryUi {
  switch (state) {
    case 'queued':
      return 'sending';
    case 'sent':
    case 'queued-in-session':
    case 'unknown':
      // 'unknown' was sent (the audit says so): shown as delivered, the reason says the state could not be computed.
      return 'delivered';
    case 'confirmed':
      return 'seen';
    case 'unconfirmed':
    case 'expired':
    case 'failed':
      return 'failed';
    default:
      throw new Error(`Unknown delivery state ${String(state)}`);
  }
}

/** HTTP status of a reply error: what the user can fix in the request is 400, a missing or dead session 404 / 409, the rest (transport, config, disk) 502. */
function statusOfReplyError(code: string): number {
  if (code === 'unknown-session') {
    return 404;
  }
  // The last six are the codes of the daemon (owned transport): a state conflict, not a gateway failure.
  const conflicts = ['session-dead', 'registry-unreadable', 'terminal-blocked', 'no-terminal', 'ambiguous-terminal', 'terminal-gone', 'daemon-not-running', 'not-owned', 'session-not-live', 'session-exited', 'session-closing', 'host-stopping', 'outcome-unknown'];
  if (conflicts.includes(code)) {
    return 409;
  }
  if (code === 'rate-limited') {
    return 429;
  }
  const request = ['text-too-long-for-hc', 'invalid-id', 'invalid-priority', 'confirm-now-required', 'invalid-text', 'text-too-long', 'empty-reply', 'empty-image', 'invalid-base64', 'upload-too-large', 'unsupported-image', 'mime-mismatch', 'invalid-index', 'invalid-image-path'];
  return request.includes(code) ? 400 : 502;
}

/** `status`: overrides the status of the code (a PUT with an unknown transport id is the caller's mistake, a transports.json that names one is a configuration error). */
function replyFailure(error: ReplyError, status?: number): RouteAnswer {
  const audit = (error as { auditError?: { message: string; fix: string } }).auditError;
  const sizeHint = error.code === 'upload-too-large' ? ` The request body is limited to 1 MiB of JSON (base64 adds a third): keep each image under ${Math.floor(MAX_UPLOAD_BYTES / 1024)} KB and the whole reply under 1 MiB.` : '';
  return fail(status ?? statusOfReplyError(error.code), error.code, `${error.reason}${audit === undefined ? '' : ` (${audit.message})`}`, `${error.fix}${sizeHint}`);
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The service
// ---------------------------------------------------------------------------------------------------------------------------------------------------

/**
 * Which transport a session uses when nobody chose one (after the per-session override of transports.json, before its global default): an owned stream-json
 * session uses `owned`. When the daemon cannot be asked, the host kind of the last successful list decides, so that the answer is "the daemon is not running"
 * (the probe of `owned` says so) and not the unrelated refusal of another transport.
 * It NEVER throws (the reply service would fail the whole send or status): a failure is "no preference" and is recorded in `problems` (by session id), which the
 * status route shows as a warning.
 */
export function createPreferredTransport(owned: OwnedSource, problems: Map<string, string>): (session: Session) => Promise<string | undefined> {
  return async (session) => {
    try {
      const found = await owned.find(session.sessionId);
      const host = found.ok ? found.view?.hostKind : owned.lastKnownHost(session.sessionId);
      problems.delete(session.sessionId);
      return host === 'stream-json' ? OWNED_TRANSPORT_ID : undefined;
    } catch (error) {
      problems.set(session.sessionId, `Whether this session is owned by the daemon could not be decided (${getErrorMessage(error)}): the default transport is shown. This is a bug of the module, report it.`);
      return undefined;
    }
  };
}

/** One service per config folder: it remembers the ids it sent (no double send on a retry), so it lives as long as the module. */
function serviceFactory(options: ModuleOptions, owned: OwnedSource, problems: Map<string, string>): () => { service: ReplyService; configDir: string; transports: readonly ReplyTransport[] } {
  const given = options.transports ?? implementedTransports;
  const withOwned = options.transports === undefined || options.daemon !== undefined;
  const transports = withOwned && !given.some((transport) => transport.id === OWNED_TRANSPORT_ID) ? [...given, createOwnedTransport(owned)] : given;
  const askOwned = createPreferredTransport(owned, problems);
  const preferredTransport = (session: Session): Promise<string | undefined> => {
    // A terminal of OpenCode or Codex is reached by hc only (no socket, no daemon send): typed there, found by the address of its record.
    if (session.hcTerminal !== undefined) {
      return Promise.resolve('hc');
    }
    return transports.some((transport) => transport.id === OWNED_TRANSPORT_ID) ? askOwned(session) : Promise.resolve(undefined);
  };
  // The registry sessions plus the owned live ones that have no registry file yet (a stream-json child writes it with its first message).
  const readSessions = async (): Promise<RegistryResult> => {
    const registry = await readRegistry(resolveSessionsDir(process.env));
    if (!registry.ok) {
      return registry;
    }
    const listed = await owned.list();
    if (!listed.ok) {
      return registry;
    }
    const now = Date.now();
    const known = new Set(registry.sessions.map((session) => session.sessionId.toLowerCase()));
    const pending = listed.sessions.filter((view) => !known.has(view.id.toLowerCase()) && view.status === 'live').map((view) => sessionFromOwned(view, now));
    return pending.length === 0 ? registry : { ...registry, sessions: [...registry.sessions, ...pending] };
  };
  let current: { service: ReplyService; configDir: string; transports: readonly ReplyTransport[] } | undefined;
  return () => {
    const configDir = defaultConfigDir(process.env);
    if (current === undefined || current.configDir !== configDir) {
      current = {
        configDir,
        transports,
        service: createReplyService({ configDir, transports, readSessions, preferredTransport, config: DEFAULT_REPLY_CONFIG }),
      };
    }
    return current;
  };
}

function toTranscriptEntry(entry: Entry): ReplyTranscriptEntry {
  const timestamp = entry.kind === 'tool-call' ? (entry.startedAt ?? entry.timestamp) : entry.timestamp;
  const base = timestamp === undefined ? {} : { timestamp };
  switch (entry.kind) {
    case 'user-prompt':
      return { type: 'user', ...base, message: { content: entry.text }, ...(entry.originKind === undefined && entry.originMsgId === undefined ? {} : { origin: { ...(entry.originKind === undefined ? {} : { kind: entry.originKind }), ...(entry.originMsgId === undefined ? {} : { msg_id: entry.originMsgId }) } }) };
    case 'queue-operation':
      return { type: 'queue-operation', operation: entry.operation, content: entry.contentPreview ?? '', ...base };
    case 'assistant-text':
    case 'thinking':
    case 'tool-call':
      return { type: 'assistant', ...base };
    case 'system-notice':
    case 'usage':
    case 'fork-ref':
    case 'unknown':
    case 'unparsable':
    case 'oversize':
      return { type: entry.kind, ...base };
    default:
      throw new Error(`Unknown transcript entry kind ${String((entry as { kind: unknown }).kind)}`);
  }
}

/** What the user sees about the marker: one sentence. */
function markerText(mode: ReplyMarkerMode): string {
  switch (mode) {
    case 'none':
      return 'Replies are sent as typed, with no origin marker line.';
    case 'short':
      return 'Replies start with a short origin marker line: [agent-manager-web #<id>].';
    case 'full':
      return 'Replies start with an origin marker line: [web reply via agent-manager #<id>].';
  }
}

/** Warns about settings the module does not read yet, instead of ignoring them silently. */
async function configWarnings(configDir: string): Promise<string[]> {
  const file = join(configDir, 'config.yml');
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? [] : [`${file} cannot be read (${getErrorMessage(error)}): the delivery settings are the defaults.`];
  }
  return /^\s*(confirmationWindow|hintAfter|mailboxExpiry)\s*:/m.test(text)
    ? [`${file} sets delivery options (confirmationWindow, hintAfter or mailboxExpiry): the module does not read them yet, the defaults apply (no confirmation timeout, hint after 15 s, mailbox expiry 15 min).`]
    : [];
}

async function messagesOf(session: Session, service: ReplyService, configDir: string, transports: readonly ReplyTransport[], owned: OwnedSource, warnings: string[]): Promise<ReplyMessageDto[]> {
  const now = Date.now();
  let records: AuditRecord[] = [];
  try {
    const audit = await readAudit(configDir, { limit: STATUS_MESSAGES, sinceMs: now - STATUS_WINDOW_MS, sessionId: session.sessionId });
    records = audit.records;
    if (audit.unreadable.length > 0) {
      warnings.push(`${audit.unreadable.length} line(s) of the reply audit could not be read (${audit.unreadable.map((line) => `${line.file}:${line.line}`).join(', ')}): some replies are not listed.`);
    }
  } catch (error) {
    warnings.push(`The reply audit cannot be read (${getErrorMessage(error)}): the delivery states are not shown. Check the permissions of ${join(configDir, 'audit')}.`);
    return [];
  }
  // OpenCode and Codex: no transcript this module reads, so a reply is never confirmed, and never called delivered (the state says what is known).
  const isTool = session.hcTerminal !== undefined;
  let transcript: ReplyTranscriptEntry[] = [];
  if (!isTool && records.some((record) => record.outcome === 'sent')) {
    const located = await transcriptPath(session.cwd, session.sessionId, resolveProjectsDir(process.env));
    if (!located.ok) {
      const { message } = located.error;
      warnings.push(`The transcript of the session was not found, so deliveries cannot be confirmed: ${message}`);
    } else {
      const tail = await readTail(located.path, { bytes: CONFIRM_TAIL_BYTES });
      if (tail.error !== undefined) {
        const { message, hint } = tail.error;
        warnings.push(`The transcript cannot be read, so deliveries cannot be confirmed: ${message} ${hint}`);
      } else {
        transcript = tail.entries.map(toTranscriptEntry);
      }
    }
  }
  // The daemon knows how its own messages went (command_lifecycle): asked once, only when a reply of the owned transport is listed.
  const ownedSent = records.some((record) => record.outcome === 'sent' && record.transport === OWNED_TRANSPORT_ID);
  const ownedView = ownedSent ? await owned.find(session.sessionId) : undefined;
  if (ownedView !== undefined && !ownedView.ok) {
    const { message, hint } = ownedView.error;
    warnings.push(`The daemon cannot be asked, so the replies sent through the owned transport are confirmed from the transcript only: ${message}. ${hint}`);
  }
  // Oldest first, so that two identical replies ("ok", "ok") each claim their own transcript line.
  const claimed = new Set<ReplyTranscriptEntry>();
  const ownedStatuses = new Map<string, DeliveryStatus | undefined>();
  for (const record of [...records].reverse()) {
    if (record.outcome === 'sent' && record.transport === OWNED_TRANSPORT_ID) {
      const uuid = owned.deliveryOf(record.msgId)?.uuid;
      const daemonMessage = uuid === undefined || ownedView === undefined || !ownedView.ok ? undefined : ownedView.view?.messages.find((message) => message.uuid === uuid);
      ownedStatuses.set(record.msgId, ownedDeliveryStatus(record, daemonMessage, transcript, claimed));
    }
  }
  // The other transports are confirmed from the transcript (id, marker or whole text). Oldest first with one shared set, so that two identical typed replies each claim their own line.
  const generalStatuses = new Map<string, DeliveryStatus | { state: 'unknown'; reason: string; hint: string }>();
  const typedClaimed = new Set<ReplyTranscriptEntry>();
  const deliveries: DeliveryRecord[] = [];
  for (const record of [...records].reverse()) {
    if (record.outcome === 'sent' && ownedStatuses.get(record.msgId) === undefined) {
      const kind = transports.find((transport) => transport.id === record.transport)?.kind ?? 'direct';
      deliveries.push({
        id: record.msgId,
        sessionId: record.sessionId,
        state: kind === 'mailbox' ? 'queued' : 'sent',
        transportId: record.transport,
        kind,
        sentAt: record.time,
        priority: record.priority,
        // The typed text lets deliveryState confirm an hc reply (origin human line). Not for owned: its prompts carry no origin, and ownedDeliveryStatus has its own rule.
        ...(record.transport === OWNED_TRANSPORT_ID ? {} : { text: record.text, imagePaths: record.imagePaths }),
        ...(record.started === undefined ? {} : { started: record.started }),
      });
    }
  }
  for (const delivery of deliveries) {
    // One reply whose state cannot be computed must not take the whole status down: it gets an explicit 'unknown' state with the error as text.
    try {
      generalStatuses.set(delivery.id, service.deliveryState(delivery, transcript, { sessionStatus: session.statusGroup, claimed: typedClaimed, siblings: deliveries }));
    } catch (error) {
      generalStatuses.set(delivery.id, {
        state: 'unknown',
        reason: `the delivery state of this reply could not be computed (${getErrorMessage(error)})`,
        hint: 'The message was sent (the audit says so). Look at the log of the session, and report this: it is a bug of agent-manager.',
      });
    }
  }
  return records.map((record): ReplyMessageDto => {
    const common = { messageId: record.msgId, sentAt: record.time, text: record.text, imageCount: record.imagePaths.length, transportId: record.transport, priority: record.priority };
    // A send whose outcome is not known (timeout, lost connection): not a failure to retry, the message may have arrived.
    if (record.outcome.startsWith('maybe-sent')) {
      return { ...common, state: 'unconfirmed', ui: 'failed', reason: record.outcome, hint: 'The message may have been delivered. Check the log of the session before sending it again.' };
    }
    if (record.outcome !== 'sent') {
      return { ...common, state: 'failed', ui: 'failed', reason: record.outcome, hint: '' };
    }
    // Every sent record is in one of the two maps (the owned ones with no evidence are in the second): see the loops above.
    if (session.hcTerminal !== undefined) {
      const name = toolName(session.hcTerminal.tool);
      return { ...common, state: 'sent', ui: deliveryUiOf('sent'), reason: `typed into the ${name} terminal ${session.hcTerminal.address} by hc send; agent-manager does not read the sessions of ${name}, so the delivery cannot be confirmed`, hint: `Look at the ${name} terminal to see that it received the message.` };
    }
    const status = ownedStatuses.get(record.msgId) ?? generalStatuses.get(record.msgId) ?? { state: 'unknown' as const, reason: 'the delivery state of this reply was not computed', hint: 'Report this: it is a bug of agent-manager.' };
    return { ...common, state: status.state, ui: deliveryUiOf(status.state), reason: status.reason, hint: status.hint ?? '' };
  });
}

export function registerReplyRoutes(kit: RouteKit, options: ModuleOptions, owned: OwnedSource): void {
  const preferenceProblems = new Map<string, string>();
  const services = serviceFactory(options, owned, preferenceProblems);

  /** What one send answered: the HTTP answer of the single route, and what a batch needs to tell the recipients apart. */
  interface SendOutcome {
    answer: RouteAnswer;
    session?: Session;
    /** The transport could not say whether the message arrived (timeout, lost connection): never retried. */
    outcomeUnknown?: boolean;
  }

  /** One reply to one session: the whole logic of POST /sessions/:sessionId/reply, shared with the batch route. A RequestError (unknown or unsafe id) is thrown. */
  async function sendOne(rawId: string | undefined, request: ReplyRequest): Promise<SendOutcome> {
      const found = await findSession(rawId, owned);
      if ('registryError' in found) {
        return { answer: fail(409, 'registry-unreadable', `The session registry cannot be read: ${found.registryError.message}`, found.registryError.hint) };
      }
      const { session } = found;
      const { service, transports } = services();
      // An owned stream-json session whose process ended: "start a new session" (the answer of a dead registry entry) would be wrong, it can be resumed.
      const ownedFound = await owned.find(session.sessionId);
      if (ownedFound.ok && (ownedFound.view?.hostKind === 'stream-json' || ownedFound.view?.hostKind === 'bg') && (ownedFound.view.state === 'exited' || ownedFound.view.state === 'interrupted')) {
        const { view } = ownedFound;
        return { session, answer: fail(409, 'owned-session-ended', `The owned session ${session.sessionId} is ${view.state}: ${view.state === 'interrupted' ? 'the daemon that owned it ended while it was live and its claude process ended with it' : 'its claude process ended'}`, 'Resume it with the Resume button of the session: the conversation continues, the turn that was lost is not replayed. Then send the reply again.') };
      }
      try {
        const record = await service.send({
          sessionId: session.sessionId,
          text: request.text,
          images: (request.images ?? []).map((image) => ({ base64: image.dataBase64, declaredMime: image.mime })),
          ...(request.priority === undefined ? {} : { priority: request.priority }),
          ...(request.confirmNow === undefined ? {} : { confirmNow: request.confirmNow }),
          ...(request.messageId === undefined ? {} : { id: request.messageId }),
          origin: 'web',
        });
        const body: ReplyOk = {
          ok: true,
          deliveryState: record.state,
          deliveryUi: deliveryUiOf(record.state),
          transportId: record.transportId,
          deliveredAs: transports.find((transport) => transport.id === record.transportId)?.deliveredAs ?? 'peer',
          handle: record.handle ?? '',
          messageId: record.id,
          duplicate: record.duplicate === true,
          auditWarning: record.auditError === undefined ? '' : `${record.auditError.message}. ${record.auditError.fix}`,
          imagesSaved: request.images?.length ?? 0,
        };
        return { session, answer: ok(body satisfies ReplyResponse) };
      } catch (error) {
        if (error instanceof ReplyError) {
          // The service does not see an owned session when the daemon cannot be asked: say that (and the fix) instead of a bare "no such session".
          if (error.code === 'unknown-session') {
            const listed = await owned.list();
            if (!listed.ok) {
              const { code, message, hint } = listed.error;
              return { session, answer: fail(409, code, `${error.reason}; the agent-manager daemon cannot be asked, so a session it owns is not known: ${message}`, hint) };
            }
          }
          return { session, answer: replyFailure(error), outcomeUnknown: error instanceof OutcomeUnknownError };
        }
        throw error;
      }
  }

  /** One recipient of a batch: never throws (the others must still be messaged), and never retries. */
  async function sendToRecipient(id: string, text: string, requestId: string | undefined): Promise<BatchRecipientResult> {
    // A request id makes the send idempotent per recipient (the service knows the ids it sent): a retried batch does not message twice.
    const request: ReplyRequest = { text, ...(requestId === undefined ? {} : { messageId: `${requestId}-${id.toLowerCase()}` }) };
    let outcome: SendOutcome;
    try {
      outcome = await sendOne(id, request);
    } catch (error) {
      if (error instanceof RequestError) {
        return { id, name: id, state: 'refused', reason: error.hint === undefined ? getErrorMessage(error) : `${getErrorMessage(error).replace(/\.$/, '')}. ${error.hint}` };
      }
      return { id, name: id, state: 'failed', reason: `Unexpected failure: ${getErrorMessage(error)}. Look at the app-core output and report it.` };
    }
    const name = outcome.session === undefined ? id : (outcome.session.name ?? outcome.session.folder);
    const { answer } = outcome;
    const body = answer.body as { ok?: unknown; duplicate?: unknown; deliveryState?: unknown; auditWarning?: unknown; error?: { code?: unknown } };
    if (answer.status === 200 && body.ok === true) {
      const reason = body.duplicate === true ? 'already sent with this request id' : typeof body.auditWarning === 'string' ? body.auditWarning : '';
      return { id, name, state: body.deliveryState === 'queued' ? 'queued' : 'sent', reason };
    }
    const reason = failureReason(answer.body);
    if (outcome.outcomeUnknown === true) {
      return { id, name, state: 'maybe-sent', reason: `${reason} The message may have arrived: look at the log of the session before sending it again.` };
    }
    const code = body.error?.code;
    const refused = answer.status < 500 || (typeof code === 'string' && REFUSED_CODES.includes(code));
    return { id, name, state: refused ? 'refused' : 'failed', reason };
  }

  // Registered before /sessions/:sessionId/reply: a router that takes the first match would read "batch" as a session id.
  kit.route(
    'POST',
    '/sessions/batch/reply',
    shaped(async (req) => {
      const { ids, text, requestId } = parseBatchBody(req.body);
      const results = await mapLimit(ids, BATCH_CONCURRENCY, (id) => sendToRecipient(id, text, requestId));
      const counts: Record<BatchRecipientState, number> = { sent: 0, queued: 0, refused: 0, 'maybe-sent': 0, failed: 0 };
      for (const result of results) {
        counts[result.state] += 1;
      }
      const body: BatchReplyOk = { ok: true, results, counts };
      return ok(body);
    }),
    { sensitive: true },
  );

  kit.route(
    'POST',
    '/sessions/:sessionId/reply',
    shaped(async (req) => (await sendOne(req.params?.['sessionId'], parseBody(req.body))).answer),
    { sensitive: true },
  );

  // The transport is a setting of transports.json (decision 19), never a field of a reply: the same file is read by the CLI (agent-manager transport).
  kit.route(
    'PUT',
    '/sessions/:sessionId/reply/transport',
    shaped(async (req) => {
      const transportId = parseTransportBody(req.body, true);
      const found = await findSession(req.params?.['sessionId'], owned);
      if ('registryError' in found) {
        return fail(409, 'registry-unreadable', `The session registry cannot be read: ${found.registryError.message}`, found.registryError.hint);
      }
      const { session } = found;
      const { configDir, transports } = services();
      try {
        const config = await setSessionTransport(configDir, session.sessionId, transportId, transports.map((transport) => transport.id));
        const body: ReplyTransportSetOk = {
          ok: true,
          sessionId: session.sessionId,
          selectedTransportId: config.perSession[session.sessionId] ?? config.default,
          sessionOverrideTransportId: config.perSession[session.sessionId] ?? null,
          defaultTransportId: config.default,
        };
        return ok(body);
      } catch (error) {
        if (error instanceof ReplyError) {
          return replyFailure(error, error.code === 'unknown-transport' || error.code === 'invalid-id' ? 400 : undefined);
        }
        throw error;
      }
    }),
  );

  kit.route(
    'PUT',
    '/reply/transport/default',
    shaped(async (req) => {
      const transportId = parseTransportBody(req.body, false);
      const { configDir, transports } = services();
      try {
        const config = await setDefaultTransport(configDir, transportId as string, transports.map((transport) => transport.id));
        const body: ReplyDefaultTransportSetOk = { ok: true, defaultTransportId: config.default };
        return ok(body);
      } catch (error) {
        if (error instanceof ReplyError) {
          return replyFailure(error, error.code === 'unknown-transport' ? 400 : undefined);
        }
        throw error;
      }
    }),
  );

  kit.route(
    'GET',
    '/sessions/:sessionId/reply/status',
    shaped(async (req) => {
      const found = await findSession(req.params?.['sessionId'], owned);
      if ('registryError' in found) {
        return fail(200, 'registry-unreadable', `The session registry cannot be read: ${found.registryError.message}`, found.registryError.hint);
      }
      const { session } = found;
      const { service, configDir, transports } = services();
      const warnings: string[] = await configWarnings(configDir);
      // An unreadable or invalid replyMarker is shown with its fix (a send fails with the same message); the status still answers.
      let replyMarker: ReplyMarkerDto;
      try {
        const setting = await service.getReplyMarker();
        replyMarker = { mode: setting.mode, source: setting.source, text: markerText(setting.mode) };
      } catch (error) {
        if (!(error instanceof ReplyError)) {
          throw error;
        }
        warnings.push(`${error.reason}. ${error.fix}`);
        replyMarker = { mode: null, source: '', text: 'The reply marker setting cannot be read, sending is refused until it is fixed (see the warnings).' };
      }
      try {
        const config = await readTransportsConfig(configDir);
        // Only the selected transport is probed on a plain poll (an hc probe spawns one process per terminal); ?probe=all is what the transport menu sends when it opens.
        const [status] = await service.getTransportStatus([session], { probe: queryValue(req.query, 'probe') === 'all' ? 'all' : 'selected' });
        const preferenceProblem = preferenceProblems.get(session.sessionId);
        if (preferenceProblem !== undefined) {
          warnings.push(preferenceProblem);
        }
        if (status === undefined) {
          return fail(200, 'transport-status-empty', 'The reply service returned no transport status', 'Report this: it is a bug of the module.');
        }
        const hasFile = await stat(join(configDir, 'transports.json')).then(
          () => true,
          () => false,
        );
        const preferredOwned = config.perSession[session.sessionId] === undefined && status.selectedTransportId === OWNED_TRANSPORT_ID && config.default !== OWNED_TRANSPORT_ID;
        const selectedFrom = config.perSession[session.sessionId] !== undefined ? 'transports.json (session override)' : preferredOwned ? 'owned session (default for sessions launched by agent-manager)' : hasFile ? 'transports.json' : 'default';
        const list = status.transports.map((entry): TransportStatusDto => {
          const probeWarnings: unknown = entry.probe.details['warnings'];
          return {
            transportId: entry.transportId,
            description: entry.description,
            kind: entry.kind,
            probed: entry.probed,
            available: entry.probe.available,
            reason: entry.probe.reason,
            fix: entry.probe.fix,
            warnings: Array.isArray(probeWarnings) ? probeWarnings.filter((warning): warning is string => typeof warning === 'string') : [],
            selected: entry.transportId === status.selectedTransportId,
            isDefault: entry.transportId === status.defaultTransportId,
            sessionOverride: entry.transportId === status.sessionOverrideTransportId,
            deliveredAs: entry.deliveredAs,
            deliveredAsText: DELIVERED_AS_TEXT[entry.deliveredAs],
            marker: transports.find((transport) => transport.id === entry.transportId)?.marker === 'none' ? 'none' : replyMarker.mode,
          };
        });
        if (!list.some((entry) => entry.selected)) {
          warnings.push(`The selected transport '${status.selectedTransportId}' (${selectedFrom}) is not one the module offers (${list.map((entry) => entry.transportId).join(', ')}): replies fail until ${join(configDir, 'transports.json')} names one of them.`);
        }
        const messages = await messagesOf(session, service, configDir, transports, owned, warnings);
        const body: ReplyStatusOk = { ok: true, sessionId: session.sessionId, sessionAlive: session.alive, selectedFrom, selectedTransportId: status.selectedTransportId, defaultTransportId: status.defaultTransportId, sessionOverrideTransportId: status.sessionOverrideTransportId, transports: list, replyMarker, messages, warnings, limits: REPLY_LIMITS };
        return ok(body);
      } catch (error) {
        if (error instanceof ReplyError) {
          return fail(200, error.code, error.reason, error.fix);
        }
        throw error;
      }
    }),
  );
}
