import type { PeerChipKind, RemotePeerDto, RemotePeersOk, RemoteRowDto } from '../remote.js';

/** Fixtures of the other machines (the tests of the panel and the dsl-scenarios share them). */

export function remoteRow(peer: string, sessionId: string, agent: string, patch: Partial<RemoteRowDto> = {}): RemoteRowDto {
  return { key: `${peer}:${sessionId}`, peer, sessionId, agent, name: `${peer}/${agent}`, folder: agent, state: 'idle', status: 'idle', alive: true, livenessProved: true, stale: false, ...patch };
}

const CHIP_TEXT: Record<PeerChipKind, string> = {
  ok: 'ok, 12 s',
  checking: 'checking',
  offline: 'unreachable (asleep or offline)',
  'not-allowed': 'not allowed yet',
  'old-version': 'old version',
  error: 'it could not do it, last answer 5 min ago',
};

const FIX: Partial<Record<PeerChipKind, { code: string; message: string; hint: string }>> = {
  offline: { code: 'unreachable', message: 'mac-m2 cannot be reached (offline or asleep)', hint: 'use the Wake button, or start mac-m2 by hand' },
  'not-allowed': {
    code: 'not-allowed',
    message: 'mac-m2 does not allow this app to do that yet',
    hint: 'use the "Ask for access" button; then the owner of mac-m2 approves it',
  },
  'old-version': { code: 'old-version', message: 'mac-m2 runs an older agent-manager that cannot do this', hint: 'on mac-m2, run: agent-manager cli update' },
  error: { code: 'remote-failed', message: 'mac-m2 could not do it (exit 1): error: the Claude Code registry is missing', hint: 'the message above comes from that machine: fix it there, then retry' },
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
