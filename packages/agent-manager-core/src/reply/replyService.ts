import { randomUUID } from 'node:crypto';
import * as realFs from 'node:fs/promises';
import { getErrorMessage } from '../util/errors.js';
import { readSessionRegistry } from '../registry/readSessionRegistry.js';
import type { ProcessInspector } from '../process/processIdentity.js';
import type { RegistryResult, Session } from '../registry/session.js';
import { appendAudit, findMaybeSentInAudit, findSentInAudit } from './store/audit.js';
import { assertTextLength, composeMessageText } from './message/compose.js';
import { DEFAULT_REPLY_CONFIG, readTransportsConfig } from './message/config.js';
import type { ReplyConfig } from './message/config.js';
import { deliveryState } from './message/deliveryState.js';
import { readReplyMarker } from './message/replyMarker.js';
import type { ReplyMarkerSetting } from './message/replyMarker.js';
import type { DeliveryContext, DeliveryRecord, DeliveryStatus, ReplyTranscriptEntry } from './message/deliveryState.js';
import { OutcomeUnknownError, ReplyError, assertSafeId } from './errors.js';
import { errorCode } from './store/fsTypes.js';
import type { ReplyFs } from './store/fsTypes.js';
import { saveUpload } from './store/uploads.js';
import { DEFAULT_PRIORITY, REPLY_PRIORITIES } from './transports/types.js';
import type { DeliveredAs, ProbeContext, ProbeResult, ReplyPriority, ReplyTransport } from './transports/types.js';

export interface ReplyImage {
  base64: string;
  declaredMime?: string;
}

export interface SendRequest {
  sessionId: string;
  text: string;
  images?: readonly ReplyImage[];
  /** Explicit transport id: wins over the per-session override and the global default. */
  transportId?: string;
  /** Default 'next'. */
  priority?: ReplyPriority;
  /** Must be true for priority 'now': it aborts the tool call that is running in the session (measured, n=1). */
  confirmNow?: boolean;
  /** The message id. Give the same id on a retry: the same id never sends twice. Default: a new UUID. */
  id?: string;
  /** Default 'web'. */
  origin?: string;
}

export interface ReplyServiceDeps {
  configDir: string;
  /** Every transport the service can use. Ids must be unique. */
  transports: readonly ReplyTransport[];
  /** The registry read. Default: readSessionRegistry(sessionsDir). Give `sessionsDir` or `readSessions`. */
  sessionsDir?: string;
  readSessions?: () => Promise<RegistryResult>;
  /**
   * The pid-reuse check of decision 30 for the default read of `sessionsDir` (ignored when `readSessions` is given: that reader owns its liveness). Without it
   * the liveness of that default read is pid-only: a pid taken by another program would show a dead session alive.
   */
  inspector?: ProcessInspector;
  /** Default: Date.now. */
  clock?: () => number;
  fs?: ReplyFs;
  config?: ReplyConfig;
  /**
   * The transport a session uses when nobody chose one: asked after the per-session override of transports.json and before the global default (so an
   * explicit request and a per-session override still win). Return undefined for "no preference". It must not throw (a failure of its own source is the
   * caller's to turn into undefined: the probe of the transport it prefers then says why that one is unavailable).
   */
  preferredTransport?: (session: Session) => Promise<string | undefined> | string | undefined;
  newId?: () => string;
  /** Most replies accepted per session in the window, whatever the transport (T-08: a runaway script cannot flood a session). Default 6 per 60 s. */
  rateLimit?: { max: number; windowMs: number };
  /** Size cap of the in-memory sent ids (LRU). Default 1000. The audit file is the durable dedupe. */
  maxSentEntries?: number;
}

const DEFAULT_MAX_SENT_ENTRIES = 1000;
const SENT_MAX_AGE_MS = 24 * 60 * 60_000;
export const DEFAULT_RATE_LIMIT = { max: 6, windowMs: 60_000 } as const;

interface SentEntry {
  promise: Promise<DeliveryRecord>;
  at: number;
  settled: boolean;
}

export interface TransportStatusEntry {
  transportId: string;
  description: string;
  kind: string;
  deliveredAs: DeliveredAs;
  probe: ProbeResult;
  /** False: this transport was not probed (it is not the selected one and nobody asked): `probe` is a placeholder, not a measurement. */
  probed: boolean;
}

export interface SessionTransportStatus {
  sessionId: string;
  /** The transport a send would use without an explicit choice. */
  selectedTransportId: string;
  /** The global default of transports.json. */
  defaultTransportId: string;
  /** The override of this session in transports.json, null when it follows the default. */
  sessionOverrideTransportId: string | null;
  transports: TransportStatusEntry[];
  /** How the liveness of the session was established (see LivenessCheck): `unknown` means that it was NOT proved. */
  livenessCheck: Session['livenessCheck'];
  livenessDetail?: string;
}

export interface ReplyService {
  send(request: SendRequest): Promise<DeliveryRecord>;
  deliveryState(record: DeliveryRecord, transcriptEntries: readonly ReplyTranscriptEntry[], context?: DeliveryContext): DeliveryStatus;
  /** The `replyMarker` setting now (config.yml, read at each call so that a change applies to the next reply). Throws a ReplyError when the file is unreadable or invalid. */
  getReplyMarker(): Promise<ReplyMarkerSetting>;
  /** `probe: 'selected'` (default) probes only the transport a send would use; 'all' probes every transport (the transport menu is open). */
  getTransportStatus(sessions: readonly Session[], options?: { permissionModes?: Record<string, string>; probe?: 'selected' | 'all' }): Promise<SessionTransportStatus[]>;
}

/** Builds the reply service (see send). Every dependency is injected so that nothing in it touches a real session in tests. */
/**
 * The context of a delivery state with the `deliveredAs` of the transport filled in. A value the caller gives wins; an explicit `undefined` from the caller must
 * not erase the one derived from the transport (a plain spread would).
 */
export function withDeliveredAs(context: DeliveryContext | undefined, derived: DeliveredAs | undefined): DeliveryContext {
  const given = context ?? {};
  const deliveredAs = given.deliveredAs ?? derived;
  return { ...given, ...(deliveredAs === undefined ? {} : { deliveredAs }) };
}

export function createReplyService(deps: ReplyServiceDeps): ReplyService {
  const fs = deps.fs ?? realFs;
  const clock = deps.clock ?? Date.now;
  const config = deps.config ?? DEFAULT_REPLY_CONFIG;
  const newId = deps.newId ?? randomUUID;
  const byId = new Map<string, ReplyTransport>();
  for (const transport of deps.transports) {
    if (byId.has(transport.id)) {
      throw new ReplyError('duplicate-transport', `two transports have the id '${transport.id}'`, 'give each transport a unique id');
    }
    byId.set(transport.id, transport);
  }
  const readSessions = deps.readSessions ?? (async (): Promise<RegistryResult> => {
    if (deps.sessionsDir === undefined) {
      throw new ReplyError('no-registry', 'the reply service has no way to read the session registry', 'pass sessionsDir or readSessions to createReplyService');
    }
    return readSessionRegistry(deps.sessionsDir, deps.inspector === undefined ? {} : { inspector: deps.inspector });
  });
  // In-flight and finished sends of this process, by message id. A promise is stored so that two concurrent sends of one id cannot both go out.
  const sent = new Map<string, SentEntry>();
  const maxSent = deps.maxSentEntries ?? DEFAULT_MAX_SENT_ENTRIES;
  const rateLimit = deps.rateLimit ?? DEFAULT_RATE_LIMIT;
  // Send times of the last window, by session id.
  const recentSends = new Map<string, number[]>();

  /** Counts one attempt against the limit and returns the way to take it back (an attempt the transport refused delivered nothing: it must not lock the session). */
  function checkRate(sessionId: string): () => void {
    const now = clock();
    const recent = (recentSends.get(sessionId) ?? []).filter((time) => now - time < rateLimit.windowMs);
    if (recent.length >= rateLimit.max) {
      recentSends.set(sessionId, recent);
      const waitS = Math.ceil((rateLimit.windowMs - (now - recent[0]!)) / 1000);
      throw new ReplyError('rate-limited', `${recent.length} replies were sent to this session in the last ${Math.round(rateLimit.windowMs / 1000)} s (limit ${rateLimit.max})`, `wait about ${waitS} s, then send again`);
    }
    recent.push(now);
    recentSends.set(sessionId, recent);
    return () => {
      const current = recentSends.get(sessionId) ?? [];
      const at = current.lastIndexOf(now);
      if (at >= 0) {
        recentSends.set(sessionId, [...current.slice(0, at), ...current.slice(at + 1)]);
      }
    };
  }

  function transportById(id: string): ReplyTransport {
    const transport = byId.get(id);
    if (transport === undefined) {
      throw new ReplyError('unknown-transport', `there is no reply transport '${id}' (known: ${[...byId.keys()].join(', ')})`, 'choose one of the known transports');
    }
    return transport;
  }

  async function chooseTransport(session: Session, explicit: string | undefined): Promise<ReplyTransport> {
    if (explicit !== undefined) {
      return transportById(explicit);
    }
    const transports = await readTransportsConfig(deps.configDir, fs);
    return transportById(transports.perSession[session.sessionId] ?? (await deps.preferredTransport?.(session)) ?? transports.default);
  }

  async function findLiveSession(sessionId: string): Promise<Session> {
    const registry = await readSessions();
    if (!registry.ok) {
      const { message, hint } = registry.error;
      throw new ReplyError('registry-unreadable', message, hint);
    }
    const session = registry.sessions.find((candidate) => candidate.sessionId === sessionId);
    if (session === undefined) {
      throw new ReplyError('unknown-session', `no session ${sessionId} in the Claude Code registry`, 'refresh the session list; the session probably ended');
    }
    if (!session.alive) {
      // A pid taken by another program (proc-start check) says so: the detail names the new program.
      const why = session.livenessCheck === 'proc-start' && session.livenessDetail !== undefined ? session.livenessDetail : 'its registry entry is stale';
      throw new ReplyError('session-dead', `the session ${sessionId} is not running (${why})`,'start a new session; the stale entry disappears by itself');
    }
    return session;
  }

  async function doSend(request: SendRequest, id: string, priority: ReplyPriority): Promise<DeliveryRecord> {
    const images = request.images ?? [];
    const origin = request.origin ?? 'web';
    // The hc `started` answer of the transport, once it accepted (an early hint of the delivery, see deliveryState).
    let started: boolean | undefined;
    const audit = (transport: string, outcome: string, imagePaths: string[]): Promise<void> =>
      appendAudit(deps.configDir, { sessionId: request.sessionId, time: clock(), text: request.text, imagePaths, transport, priority, outcome, msgId: id, ...(started === undefined ? {} : { started }) }, fs);
    let transportId = request.transportId ?? '?';
    // Files saved for this message so far; removed again when the message is not sent.
    const imagePaths: string[] = [];
    // Takes this attempt back from the rate limit; set once the slot is counted, cleared once the transport accepted the message.
    let refundSlot: (() => void) | undefined;
    try {
      const session = await findLiveSession(request.sessionId);
      const transport = await chooseTransport(session, request.transportId);
      transportId = transport.id;
      // No silent fallback: an unavailable transport is an error naming the probe's reason and fix.
      const probe = await transport.probe(session);
      if (!probe.available) {
        throw new ReplyError('transport-unavailable', `the '${transport.id}' transport is not available for this session: ${probe.reason}`, probe.fix);
      }
      // A transport that declares marker 'none' (owned) wins over the setting. Read and validated BEFORE any side effect (rate-limit slot, saved files): an unreadable
      // or invalid replyMarker fails the send at once, never a silent default.
      const marker = transport.marker === 'none' ? 'none' : (await readReplyMarker(deps.configDir, fs)).mode;
      // Counted here: the transport is known to work, and the files of the reply are not saved yet.
      refundSlot = checkRate(request.sessionId);
      for (const [index, image] of images.entries()) {
        const saved = await saveUpload({ configDir: deps.configDir, sessionId: request.sessionId, msgId: id, index, base64: image.base64, declaredMime: image.declaredMime, fs });
        imagePaths.push(saved.path);
      }
      const text = composeMessageText({ text: request.text, imagePaths, id, marker });
      const result = await transport.send(session, { id, text, imagePaths, priority, origin });
      if (!result.accepted) {
        throw new ReplyError('transport-refused', `the '${transport.id}' transport did not accept the message (${result.detail})`, 'switch transport or retry');
      }
      // Accepted by the transport: from here on the attempt counts, whatever happens to the audit.
      refundSlot = undefined;
      started = result.started;
      const record: DeliveryRecord = { id, sessionId: request.sessionId, state: transport.kind === 'mailbox' ? 'queued' : 'sent', transportId: transport.id, kind: transport.kind, sentAt: result.sentAt, priority, ...(result.handle === undefined ? {} : { handle: result.handle }) };
      // The pid was not proved to be the session (no procStart comparison possible): the message went out on the pid answer alone, and the record says so.
      if (session.livenessCheck === 'unknown') {
        record.livenessWarning = `the session was not proved to be running (${session.livenessDetail ?? 'its liveness could not be checked'}): the reply was sent on the pid answer alone`;
      }
      // The message is delivered from here on: a failing audit write is reported on the record, never thrown (a throw would free the id for a second send).
      try {
        await audit(transport.id, 'sent', imagePaths);
      } catch (auditError) {
        record.auditError = { message: `the message was delivered but its audit record could not be written: ${getErrorMessage(auditError)}`, fix: 'check the permissions and free space of the audit folder; do not send this message again' };
      }
      return record;
    } catch (caught) {
      let error: unknown = caught;
      // An attempt that delivered nothing (a refusal, a timeout, a bad image) does not count against the limit: a blocked terminal must not lock the session out.
      const unknownOutcome = caught instanceof OutcomeUnknownError;
      if (!unknownOutcome) {
        refundSlot?.();
      }
      // An unknown outcome keeps its uploads: the message may have been delivered and refers to them.
      const leftovers = unknownOutcome ? undefined : await removeUploads(imagePaths);
      if (leftovers !== undefined) {
        error = error instanceof ReplyError
          ? Object.assign(new ReplyError(error.code, `${error.reason} (and ${leftovers})`, error.fix), { cause: error })
          : new ReplyError('upload-cleanup-failed', `${getErrorMessage(error)} (and ${leftovers})`, 'delete the listed files by hand');
      }
      const outcome = `${unknownOutcome ? 'maybe-sent' : error instanceof ReplyError && (error.code === 'transport-unavailable' || error.code === 'rate-limited' || error.code === 'unknown-session' || error.code === 'session-dead') ? 'refused' : 'failed'}: ${getErrorMessage(error)}`;
      // The failure itself is the answer: a failing audit write must not hide it or change its code; it is attached as `auditError`.
      try {
        await audit(transportId, outcome, []);
      } catch (auditError) {
        if (error instanceof Error) {
          Object.assign(error, { auditError: { message: `the audit record of this failure could not be written: ${getErrorMessage(auditError)}`, fix: 'check the permissions and free space of the audit folder' } });
        } else {
          error = new ReplyError('send-failed', `${getErrorMessage(error)} (and the audit record could not be written: ${getErrorMessage(auditError)})`, 'check the permissions of the audit folder');
        }
      }
      throw error;
    }
  }

  /** Removes the files saved for a message that was not sent. Returns a sentence naming what could not be removed, or undefined when all is gone. */
  async function removeUploads(paths: readonly string[]): Promise<string | undefined> {
    const failures: string[] = [];
    for (const path of paths) {
      try {
        await fs.unlink(path);
      } catch (error) {
        if (errorCode(error) !== 'ENOENT') {
          failures.push(`${path} (${getErrorMessage(error)})`);
        }
      }
    }
    return failures.length === 0 ? undefined : `the uploaded files of this message could not be removed: ${failures.join('; ')}`;
  }

  async function send(request: SendRequest): Promise<DeliveryRecord> {
    assertSafeId('session id', request.sessionId);
    const id = request.id ?? newId();
    assertSafeId('message id', id);
    const priority = request.priority ?? DEFAULT_PRIORITY;
    if (!REPLY_PRIORITIES.includes(priority)) {
      throw new ReplyError('invalid-priority', `the priority must be one of ${REPLY_PRIORITIES.join(', ')}, got ${JSON.stringify(priority)}`, 'use now, next or later');
    }
    if (priority === 'now' && request.confirmNow !== true) {
      throw new ReplyError('confirm-now-required', "priority 'now' aborts the tool call the session is running (measured)", "ask the user to confirm, then send again with confirmNow: true, or use priority 'next'");
    }
    if (typeof request.text !== 'string') {
      throw new ReplyError('invalid-text', 'the reply text must be a string', 'send the text as a string');
    }
    assertTextLength(request.text);

    const now = clock();
    const earlier = sent.get(id);
    if (earlier !== undefined && !(earlier.settled && now - earlier.at > SENT_MAX_AGE_MS)) {
      // Most recently used goes last (LRU order).
      sent.delete(id);
      sent.set(id, earlier);
      return { ...(await earlier.promise), duplicate: true };
    }
    // Registered synchronously (no await before it) so that a concurrent call with this id finds it; a failed send is forgotten so that a retry is possible.
    const attempt = (async (): Promise<DeliveryRecord> => {
      const fromAudit = await findSentInAudit(deps.configDir, id, fs);
      if (fromAudit !== undefined) {
        const transport = byId.get(fromAudit.transport);
        return { id, sessionId: fromAudit.sessionId, state: transport?.kind === 'mailbox' ? 'queued' : 'sent', transportId: fromAudit.transport, kind: transport?.kind ?? 'direct', sentAt: fromAudit.time, priority: fromAudit.priority, duplicate: true };
      }
      // An earlier attempt of this id whose outcome is not known may have been delivered: sending again could duplicate the prompt. The caller looks at the
      // session first, then sends with a NEW id (the same id never silently resends).
      const maybe = await findMaybeSentInAudit(deps.configDir, id, fs);
      if (maybe !== undefined) {
        throw new ReplyError('outcome-unknown', `an earlier attempt to send message ${id} (via ${maybe.transport}) has an unknown outcome and may have been delivered (state: unconfirmed)`, 'check the log of the session; if the message did not arrive, send it again with a new message id (leave the id out to get one)');
      }
      return doSend(request, id, priority);
    })();
    const entry: SentEntry = { promise: attempt, at: now, settled: false };
    sent.set(id, entry);
    // Only a failed send (nothing was sent) is forgotten; a successful one stays, even when its audit write failed.
    attempt.then(
      () => {
        entry.settled = true;
        evictSent(now);
      },
      () => {
        if (sent.get(id) === entry) {
          sent.delete(id);
        }
      },
    );
    return attempt;
  }

  // Keeps the map bounded: drops settled entries older than 24 h, then the least recently used settled ones above the cap. The audit file stays the durable dedupe.
  function evictSent(now: number): void {
    for (const [key, entry] of sent) {
      if (entry.settled && now - entry.at > SENT_MAX_AGE_MS) {
        sent.delete(key);
      }
    }
    for (const [key, entry] of sent) {
      if (sent.size <= maxSent) {
        break;
      }
      if (entry.settled) {
        sent.delete(key);
      }
    }
  }

  async function getTransportStatus(sessions: readonly Session[], options: { permissionModes?: Record<string, string>; probe?: 'selected' | 'all' } = {}): Promise<SessionTransportStatus[]> {
    const transportsConfig = await readTransportsConfig(deps.configDir, fs);
    return Promise.all(
      sessions.map(async (session) => {
        const context: ProbeContext = {};
        const mode = options.permissionModes?.[session.sessionId];
        if (mode !== undefined) {
          context.permissionMode = mode;
        }
        const override = transportsConfig.perSession[session.sessionId] ?? null;
        const selectedId = override ?? (await deps.preferredTransport?.(session)) ?? transportsConfig.default;
        const transports = await Promise.all(
          [...byId.values()].map(async (transport): Promise<TransportStatusEntry> => {
            // Lazy: a transport nobody selected is probed only on demand (an hc probe spawns one process per terminal).
            if (options.probe !== 'all' && transport.id !== selectedId) {
              const placeholder: ProbeResult = { available: false, reason: 'not checked yet (the transport menu checks every transport when it opens)', fix: 'open the transport menu', details: { notProbed: true } };
              return { transportId: transport.id, description: transport.describe(), kind: transport.kind, deliveredAs: transport.deliveredAs, probe: placeholder, probed: false };
            }
            let probe: ProbeResult;
            try {
              probe = await transport.probe(session, context);
            } catch (error) {
              probe = { available: false, reason: `the probe itself failed: ${getErrorMessage(error)}`, fix: 'report this: probe() must not throw', details: {} };
            }
            return { transportId: transport.id, description: transport.describe(), kind: transport.kind, deliveredAs: transport.deliveredAs, probe, probed: true };
          }),
        );
        return { sessionId: session.sessionId, selectedTransportId: selectedId, defaultTransportId: transportsConfig.default, sessionOverrideTransportId: override, transports, livenessCheck: session.livenessCheck, ...(session.livenessDetail === undefined ? {} : { livenessDetail: session.livenessDetail }) };
      }),
    );
  }

  return {
    send,
    deliveryState: (record, entries, context) => deliveryState(record, entries, clock(), config, withDeliveredAs(context, byId.get(record.transportId)?.deliveredAs)),
    getReplyMarker: () => readReplyMarker(deps.configDir, fs),
    getTransportStatus,
  };
}
