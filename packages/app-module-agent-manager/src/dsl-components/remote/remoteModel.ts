import type { PeerChipKind, RemotePeerDto, RemotePeersOk } from '@/commons/remote.js';
import type { ChipVariant } from '../ui/Chip.js';

/** While a peer is being checked the list is asked again soon; once every peer has answered, as often as the server lets a peer be called (30 s). */
export const FAST_POLL_MS = 4000;
export const SLOW_POLL_MS = 30_000;

export function pollDelay(list: RemotePeersOk | undefined): number {
  return list !== undefined && list.peers.some((peer) => peer.refreshing || peer.chip.kind === 'checking') ? FAST_POLL_MS : SLOW_POLL_MS;
}

/** Colour is never the only signal: the chip text and its icon say it too. */
export const CHIP_VARIANT: Record<PeerChipKind, ChipVariant> = { ok: 'success', checking: 'neutral', offline: 'warning', 'not-allowed': 'warning', 'old-version': 'warning', error: 'danger' };
export const CHIP_ICON: Record<PeerChipKind, string> = { ok: 'circle-check', checking: 'loader-circle', offline: 'moon', 'not-allowed': 'shield-alert', 'old-version': 'circle-help', error: 'circle-alert' };

/** The text of a chip now: the age of an answer keeps counting between two polls; the other chips say what the server said. */
export function chipText(peer: RemotePeerDto, ageNowMs: number | undefined): string {
  return peer.chip.kind === 'ok' && ageNowMs !== undefined ? `ok, ${ageLabel(ageNowMs)}` : peer.chip.text;
}

export function ageLabel(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 90) {
    return `${s} s`;
  }
  return s < 90 * 60 ? `${Math.round(s / 60)} min` : s < 36 * 3600 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} d`;
}

/** The id of a message to a remote agent: a UUID (the allow entry types it), the SAME one on a retry. */
export function newRemoteMessageId(): string {
  return crypto.randomUUID();
}
