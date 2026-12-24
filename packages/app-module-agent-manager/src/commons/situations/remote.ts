import type { PeerChipKind, RemotePeerDto, RemotePeersOk, RemoteRowDto } from '../remote.js';

/** Fixtures of the other machines (the tests of the panel and the dsl-scenarios share them). */

export function remoteRow(peer: string, sessionId: string, agent: string, patch: Partial<RemoteRowDto> = {}): RemoteRowDto {
  return { key: `${peer}:${sessionId}`, peer, sessionId, agent, name: `${peer}/${agent}`, folder: agent, state: 'idle', status: 'idle', alive: true, livenessProved: true, stale: false, ...patch };
}

const CHIP_TEXT: Record<PeerChipKind, string> = {
  ok: 'ok, 12 s',
  checking: 'checking',
  offline: 'unreachable (asleep or offline)',
  'not-allowed': 'not allowed (ask)',
  'old-version': 'old version',
  error: 'error: remote-failed',
};

const FIX: Partial<Record<PeerChipKind, { code: string; message: string; hint: string }>> = {
  offline: { code: 'unreachable', message: 'mac-m2 cannot be reached (offline or asleep)', hint: 'if it sleeps and Wake-on-LAN is set up, use the Wake button (machine wake mac-m2); else start it and check with: machine ping mac-m2' },
  'not-allowed': {
    code: 'not-allowed',
    message: 'mac-m2 does not allow this command yet (refused:not-allowed)',
    hint: "ask mac-m2 for the set once: run  agent-manager remote manifest | machine batch-allow mac-m2 --manifest - --ttl 7d --why \"agent-manager: list and reply\"  (the \"Ask for the set\" button does the same); its owner approves with 'machine admin allow-set mac-m2 <set-id>'",
  },
  'old-version': { code: 'old-version', message: 'mac-m2 runs an agent-manager without \'sessions list\'', hint: "update agent-manager on mac-m2: run 'agent-manager cli update' there" },
  error: { code: 'remote-failed', message: "'agent-manager sessions list' failed on mac-m2 (exit 1): error: the Claude Code registry is missing", hint: "the message above is the peer's own; fix it there, then retry" },
};

export function remotePeer(peer: string, kind: PeerChipKind, rows: RemoteRowDto[], patch: Partial<RemotePeerDto> = {}): RemotePeerDto {
  const failure = FIX[kind];
  return {
    peer,
    chip: { kind, text: CHIP_TEXT[kind] },
    ...(kind === 'ok' ? { ageMs: 12_000 } : kind === 'offline' || kind === 'error' ? { ageMs: 300_000 } : {}),
    stale: rows.some((row) => row.stale),
    refreshing: kind === 'checking',
    rows,
    actions: { wake: kind === 'offline', askForSet: kind === 'not-allowed' },
    manifestCheckCommand: `agent-manager remote manifest | machine batch-allow ${peer} --manifest - --check`,
    manifestSendCommand: `agent-manager remote manifest | machine batch-allow ${peer} --manifest - --ttl 7d --why "agent-manager: list and reply"`,
    ...(failure === undefined ? {} : { failure: { code: failure.code, message: failure.message.replace('mac-m2', peer), hint: failure.hint.split('mac-m2').join(peer) } }),
    ...patch,
  };
}

export function remoteList(peers: RemotePeerDto[], patch: Partial<RemotePeersOk> = {}): RemotePeersOk {
  return { ok: true, configured: true, file: 'remote-peers.json', hint: '', peers, generatedAt: '2026-12-24T10:00:00.000Z', ...patch };
}

export const REMOTE_SHOP = 'aaaaaaaa-1111-4222-8333-444444444444';
export const REMOTE_API = 'cccccccc-1111-4222-8333-444444444444';
