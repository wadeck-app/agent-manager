import { hostname } from 'node:os';
import { defaultConfigDir, getErrorMessage } from '@wadeck-app/agent-manager-core';
import {
  REMOTE_PEERS_EXAMPLE,
  RemoteError,
  buildManifest,
  createMachineRunTransport,
  createMachineRunner,
  createPeerCache,
  manifestCommandLine,
  originLabel,
  readRemotePeers,
  type PeerCache,
  type PeerSnapshot,
  type RemotePeersSetting,
  type RemoteSessionRow,
  type RemoteTransport,
} from '@wadeck-app/agent-manager-core/remote';
import type { AgentState } from '../commons/api.js';
import { ageText } from '../commons/remote.js';
import type { PeerChipKind, RemoteAskOk, RemoteManifestOk, RemotePeerDto, RemotePeersOk, RemoteReplyOk, RemoteRowDto } from '../commons/remote.js';
import { CodedRequestError, fail, shaped } from './apiError.js';
import type { RouteAnswer, RouteKit } from './routeKit.js';
import { ok } from './routeKit.js';

/** What a test (or a future caller) can replace. Default: `machine run` and `<config dir>/remote-peers.json`. */
export interface RemoteOptions {
  transport?: RemoteTransport;
  /** The configured peers. Default: readRemotePeers(<config dir>). */
  peers?: () => Promise<RemotePeersSetting>;
  clock?: () => number;
  /** The name of THIS machine in the origin label of a reply (a label only). Default: the host name. */
  machineName?: string;
}

const STATUS_OF: Record<string, number> = {
  'invalid-request': 400,
  'not-allowed': 403,
  denied: 403,
  'unknown-machine': 404,
  unreachable: 502,
  'old-version': 502,
  'remote-failed': 502,
  'bad-answer': 502,
  timeout: 504,
  'machine-missing': 503,
};

function failureOf(error: unknown): RouteAnswer {
  if (error instanceof RemoteError) {
    return fail(STATUS_OF[error.code] ?? 502, `remote-${error.code}`, getErrorMessage(error), error.fix);
  }
  throw error;
}

export function remoteStateOf(row: RemoteSessionRow): AgentState {
  if (!row.alive) {
    return 'ended';
  }
  if (row.status === 'waiting') {
    return 'needs-you';
  }
  if (row.status === 'busy' || row.status === 'shell') {
    return 'working';
  }
  return row.status === 'idle' ? 'idle' : 'other';
}

/** The chip of a peer in error says the problem in plain words, never the code. */
const ERROR_WORDS: Record<string, string> = {
  timeout: 'no answer in time',
  denied: 'refused by its owner',
  'remote-failed': 'it could not do it',
  'bad-answer': 'unreadable answer',
  'machine-missing': 'machine tool missing',
  'unknown-machine': 'unknown machine',
  'invalid-request': 'bad request',
};

function chipOf(snapshot: PeerSnapshot, now: number): RemotePeerDto['chip'] {
  const failure = snapshot.failure;
  if (snapshot.state === 'never') {
    return { kind: 'checking', text: 'checking' };
  }
  if (snapshot.state === 'ok') {
    return { kind: 'ok', text: `ok, ${ageText(now - (snapshot.fetchedAt ?? now))}` };
  }
  const lastAnswer = snapshot.fetchedAt === undefined ? '' : `, last answer ${ageText(now - snapshot.fetchedAt)} ago`;
  const kinds: Record<string, [PeerChipKind, string]> = {
    unreachable: ['offline', 'unreachable (asleep or offline)'],
    'not-allowed': ['not-allowed', 'not allowed yet'],
    'old-version': ['old-version', 'old version'],
  };
  const known = failure === undefined ? undefined : kinds[failure.code];
  return known === undefined ? { kind: 'error', text: `${ERROR_WORDS[failure?.code ?? ''] ?? 'problem'}${lastAnswer}` } : { kind: known[0], text: `${known[1]}${lastAnswer}` };
}

function rowOf(peer: string, row: RemoteSessionRow, stale: boolean): RemoteRowDto {
  const agent = row.name ?? row.folder;
  return {
    key: `${peer}:${row.sessionId}`,
    peer,
    sessionId: row.sessionId,
    agent,
    name: `${peer}/${agent}`,
    folder: row.folder,
    state: remoteStateOf(row),
    status: row.status,
    ...(row.waitingFor === undefined ? {} : { waitingFor: row.waitingFor }),
    ...(row.statusUpdatedAt === undefined ? {} : { statusUpdatedAt: row.statusUpdatedAt }),
    alive: row.alive,
    livenessProved: row.livenessCheck === 'proc-start',
    ...(row.livenessDetail === undefined ? {} : { livenessDetail: row.livenessDetail }),
    stale,
  };
}

function peerDto(snapshot: PeerSnapshot, now: number): RemotePeerDto {
  const { peer, failure } = snapshot;
  return {
    peer,
    chip: chipOf(snapshot, now),
    ...(snapshot.fetchedAt === undefined ? {} : { ageMs: Math.max(0, now - snapshot.fetchedAt) }),
    stale: snapshot.stale,
    refreshing: snapshot.refreshing,
    ...(snapshot.agentManagerVersion === undefined ? {} : { agentManagerVersion: snapshot.agentManagerVersion }),
    ...(failure === undefined ? {} : { failure: { code: failure.code, message: failure.message, hint: failure.fix } }),
    rows: snapshot.sessions.map((row) => rowOf(peer, row, snapshot.stale)),
    actions: { wake: failure?.code === 'unreachable', askForSet: failure?.code === 'not-allowed' },
    manifestCheckCommand: manifestCommandLine(peer, 'check'),
    manifestSendCommand: manifestCommandLine(peer, 'send'),
  };
}

const MESSAGE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseReplyBody(body: unknown): { text: string; messageId: string } {
  const bad = (message: string, hint: string): never => {
    throw new CodedRequestError(400, 'bad-request', message, hint);
  };
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return bad('The body must be a JSON object', 'Send {"text": "...", "messageId": "<uuid>"}.');
  }
  const extra = Object.keys(body).filter((key) => key !== 'text' && key !== 'messageId');
  if (extra.length > 0) {
    return bad(`Unknown field(s) in the body: ${extra.map((key) => `'${key.slice(0, 40)}'`).join(', ')}`, 'The fields are text and messageId (text only for now).');
  }
  const text: unknown = Reflect.get(body, 'text');
  const messageId: unknown = Reflect.get(body, 'messageId');
  if (typeof text !== 'string') {
    return bad(`'text' must be a string, got ${text === undefined ? 'nothing' : typeof text}`, 'Send {"text": "..."}.');
  }
  if (typeof messageId !== 'string' || !MESSAGE_ID.test(messageId)) {
    return bad("'messageId' must be a UUID made for this message", 'Make one per message and send the SAME one on a retry: the peer never sends twice.');
  }
  return { text, messageId };
}

/** The remote side of the module: GET /remote/peers (a read that starts the refresh, never waits for it), the manifest, a reply, wake and ask-for-set (T-37). */
export function registerRemoteRoutes(kit: RouteKit, options: RemoteOptions = {}): void {
  const clock = options.clock ?? Date.now;
  let transport: RemoteTransport | undefined = options.transport;
  let cache: PeerCache | undefined;
  const transportOf = (): RemoteTransport => (transport ??= createMachineRunTransport({ runner: createMachineRunner() }));
  const cacheOf = (): PeerCache => (cache ??= createPeerCache({ transport: transportOf(), clock }));
  const peersOf = (): Promise<RemotePeersSetting> => (options.peers ?? ((): Promise<RemotePeersSetting> => readRemotePeers(defaultConfigDir(process.env))))();
  const machineName = options.machineName ?? hostname();

  /** The peer must be one the user configured: an argv element of `machine run` never comes from a request alone. */
  async function configuredPeer(raw: string | undefined): Promise<string> {
    const setting = await peersOf();
    const peer = setting.peers.find((name) => name === raw);
    if (peer === undefined) {
      throw new CodedRequestError(404, 'remote-unknown-peer', `'${String(raw).slice(0, 40)}' is not a configured peer`, setting.exists ? `Configured: ${setting.peers.join(', ') || 'none'}. Edit ${setting.file}.` : `Create ${setting.file} as ${REMOTE_PEERS_EXAMPLE}.`);
    }
    return peer;
  }

  kit.route('GET', '/remote/peers', async () => {
    let setting: RemotePeersSetting;
    try {
      setting = await peersOf();
    } catch (error) {
      return failureOf(error);
    }
    const now = clock();
    // The refresh starts here and is never awaited: a slow or asleep peer must not blank the page. The cache keeps it to one call per peer per 30 s.
    for (const peer of setting.peers) {
      void cacheOf().refresh(peer);
    }
    const body: RemotePeersOk = {
      ok: true,
      configured: setting.exists,
      file: setting.file,
      hint: setting.exists ? (setting.peers.length === 0 ? `${setting.file} lists no machine: add names (run 'machine list' to see them).` : '') : `No other machine is configured. Create ${setting.file} as ${REMOTE_PEERS_EXAMPLE} (names from 'machine list').`,
      peers: setting.peers.map((peer) => peerDto(cacheOf().peek(peer), now)),
      generatedAt: new Date(now).toISOString(),
    };
    return ok(body);
  }, { shellErrors: true });

  kit.route(
    'GET',
    '/remote/:peer/manifest',
    shaped(async (req) => {
      const peer = await configuredPeer(req.params?.['peer']);
      const body: RemoteManifestOk = { ok: true, peer, manifest: buildManifest(), checkCommand: manifestCommandLine(peer, 'check'), sendCommand: manifestCommandLine(peer, 'send') };
      return ok(body);
    }),
  );

  kit.route(
    'POST',
    '/remote/:peer/sessions/:sessionId/reply',
    shaped(async (req) => {
      const peer = await configuredPeer(req.params?.['peer']);
      const sessionId = req.params?.['sessionId'] ?? '';
      const { text, messageId } = parseReplyBody(req.body);
      // Only an agent this machine showed from that peer: a session id from nowhere is never forwarded.
      if (!cacheOf().peek(peer).sessions.some((row) => row.sessionId === sessionId)) {
        throw new CodedRequestError(404, 'remote-unknown-agent', `${peer} has no agent '${sessionId.slice(0, 40)}' in the last list`, 'Wait for the list of that machine (the chip shows its state), then pick the agent again.');
      }
      try {
        // A click of the user: the call may wake a sleeping peer (decision 4). The background list never does.
        const record = await transportOf().reply(peer, { sessionId, messageId, origin: originLabel(machineName), text, allowWake: true });
        const body: RemoteReplyOk = {
          ok: true,
          peer,
          sessionId,
          messageId,
          state: record.state,
          transportId: record.transportId,
          duplicate: record.duplicate,
          text: `${record.duplicate ? 'Already sent to' : 'Sent to'} ${peer} through ${record.transportId}. Delivery is not confirmed from here: the next list shows the agent's state.`,
        };
        return ok(body);
      } catch (error) {
        if (error instanceof RemoteError && error.code !== 'invalid-request') {
          cacheOf().noteFailure(peer, error);
        }
        return failureOf(error);
      }
    }),
    { sensitive: true },
  );

  kit.route(
    'POST',
    '/remote/:peer/wake',
    shaped(async (req) => {
      const peer = await configuredPeer(req.params?.['peer']);
      try {
        await transportOf().wake(peer);
      } catch (error) {
        return failureOf(error);
      }
      cacheOf().invalidate(peer);
      void cacheOf().refresh(peer);
      return ok({ ok: true, peer, text: `${peer} answered after the wake.` });
    }),
    // Called by the page action `wakeRemotePeer` (the shell fetcher reads the top-level message).
    { shellErrors: true },
  );

  kit.route(
    'POST',
    '/remote/:peer/ask-for-set',
    shaped(async (req) => {
      const peer = await configuredPeer(req.params?.['peer']);
      try {
        const result = await transportOf().askForSet(peer);
        cacheOf().invalidate(peer);
        const body: RemoteAskOk = { ok: true, peer, summary: result.summary, text: `The request was sent to ${peer}. Its owner must approve it; until then ${peer} stays 'not allowed yet'.` };
        return ok(body);
      } catch (error) {
        return failureOf(error);
      }
    }),
    { sensitive: true },
  );
}

