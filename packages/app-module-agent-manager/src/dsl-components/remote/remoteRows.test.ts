import { describe, expect, it } from 'vitest';
import { REMOTE_API, REMOTE_SHOP, remoteList, remotePeer, remoteRow } from '@/commons/situations/remote.js';
import { isRemoteId, lastAnswerText, remoteAgentRows, remoteDetailLine } from './remoteRows.js';

const NOW = 1_000_000_000;
const SHOP = remoteRow('mac-m2', REMOTE_SHOP, 'shop', { state: 'needs-you', status: 'waiting', waitingFor: 'permission prompt', statusUpdatedAt: NOW - 60_000 });
const API = remoteRow('mac-m2', REMOTE_API, 'api', { stale: true });

describe('remoteAgentRows', () => {
  it('makes one read-only row per remote agent, named <machine>/<agent>, keyed <machine>:<session>, never pinned, marked, grouped or seen-tracked', () => {
    const rows = remoteAgentRows(remoteList([remotePeer('mac-m2', 'ok', [SHOP])]), NOW);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      sessionId: `mac-m2:${REMOTE_SHOP}`,
      displayName: 'mac-m2/shop',
      folder: 'shop',
      state: 'needs-you',
      pinned: false,
      pinOrder: -1,
      customGroupId: null,
      flagged: false,
      unread: false,
      subagentCount: 0,
      reason: 'permission prompt',
      statusUpdatedAt: NOW - 60_000,
    });
    expect(rows[0]!.remote?.row).toBe(SHOP);
    expect(rows[0]!.remote?.chip.kind).toBe('ok');
  });

  it('dates the answer: the age of the list counts back from the moment this page received it', () => {
    const [row] = remoteAgentRows(remoteList([remotePeer('mac-m2', 'offline', [API], { ageMs: 9 * 60_000 })]), NOW);
    expect(row!.remote?.answeredAt).toBe(NOW - 9 * 60_000);
    expect(row!.remote?.row.stale).toBe(true);
  });

  it('a machine that never answered has no date, and no list gives no row', () => {
    const [row] = remoteAgentRows(remoteList([remotePeer('mac-m2', 'checking', [API])]), NOW);
    expect(row!.remote?.answeredAt).toBeUndefined();
    expect(remoteAgentRows(undefined, NOW)).toEqual([]);
  });

  it('two machines with the same folder stay two rows with two distinct ids', () => {
    const rows = remoteAgentRows(remoteList([remotePeer('mac-m2', 'ok', [SHOP]), remotePeer('thinkcentre', 'ok', [remoteRow('thinkcentre', REMOTE_SHOP, 'shop')])]), NOW);
    expect(new Set(rows.map((row) => row.sessionId)).size).toBe(2);
  });
});

describe('remote helpers', () => {
  it('a remote id has a colon (a local id is a UUID)', () => {
    expect(isRemoteId(`mac-m2:${REMOTE_SHOP}`)).toBe(true);
    expect(isRemoteId(REMOTE_SHOP)).toBe(false);
  });

  it('says how old the last answer is, or that there is none', () => {
    const [fresh] = remoteAgentRows(remoteList([remotePeer('mac-m2', 'ok', [SHOP], { ageMs: 10_000 })]), NOW);
    expect(lastAnswerText(fresh!, NOW + 5 * 60_000)).toBe('Last answer from mac-m2: 5 min ago');
    const [never] = remoteAgentRows(remoteList([remotePeer('mac-m2', 'checking', [SHOP])]), NOW);
    expect(lastAnswerText(never!, NOW)).toBe('mac-m2 has not answered yet');
  });

  it('the line of a row says why it needs you, or that the machine did not answer; never an invented activity', () => {
    const [needs] = remoteAgentRows(remoteList([remotePeer('mac-m2', 'ok', [SHOP])]), NOW);
    expect(remoteDetailLine(needs!)).toBe('permission prompt');
    const [stale] = remoteAgentRows(remoteList([remotePeer('mac-m2', 'offline', [API])]), NOW);
    expect(remoteDetailLine(stale!)).toBe('mac-m2 did not answer the last check: last known state');
    const [idle] = remoteAgentRows(remoteList([remotePeer('mac-m2', 'ok', [remoteRow('mac-m2', REMOTE_API, 'api')])]), NOW);
    expect(remoteDetailLine(idle!)).toBe('');
  });
});
