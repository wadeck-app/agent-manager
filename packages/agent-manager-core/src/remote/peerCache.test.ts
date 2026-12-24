import { describe, expect, it } from 'vitest';
import { MIN_PEER_INTERVAL_MS, createPeerCache } from './peerCache.js';
import type { SessionsListPayload } from './protocol.js';
import { RemoteError } from './remoteTransport.js';

const payload = (id: string): SessionsListPayload => ({
  schema: 1,
  agentManagerVersion: '1',
  generatedAt: 0,
  unreadable: 0,
  sessions: [{ sessionId: id, folder: 'shop', status: 'idle', statusGroup: 'idle', alive: true, livenessCheck: 'proc-start' }],
});

function setup(steps: (Promise<SessionsListPayload> | (() => Promise<SessionsListPayload>))[]): { cache: ReturnType<typeof createPeerCache>; calls: string[]; advance: (ms: number) => void } {
  let now = 1_000_000;
  const calls: string[] = [];
  const queue = [...steps];
  const cache = createPeerCache({
    clock: () => now,
    transport: {
      list: (peer) => {
        calls.push(peer);
        const step = queue.shift();
        return typeof step === 'function' ? step() : (step ?? Promise.reject(new Error('no step')));
      },
    },
  });
  return { cache, calls, advance: (ms) => void (now += ms) };
}

describe('peer cache', () => {
  it('one call in flight per peer: concurrent refreshes share it', async () => {
    let release: (value: SessionsListPayload) => void = () => undefined;
    const { cache, calls } = setup([new Promise<SessionsListPayload>((resolve) => (release = resolve))]);
    const first = cache.refresh('a');
    const second = cache.refresh('a');
    expect(cache.peek('a').refreshing).toBe(true);
    release(payload('s1'));
    expect((await first).sessions).toHaveLength(1);
    expect(await second).toBe(await first);
    expect(calls).toEqual(['a']);
  });

  it('30 s minimum: a second refresh inside the interval makes no call, after it makes one', async () => {
    const { cache, calls, advance } = setup([Promise.resolve(payload('s1')), Promise.resolve(payload('s2'))]);
    await cache.refresh('a');
    advance(MIN_PEER_INTERVAL_MS - 1);
    await cache.refresh('a');
    expect(calls).toHaveLength(1);
    advance(1);
    expect((await cache.refresh('a')).sessions[0]?.sessionId).toBe('s2');
  });

  it('a failure keeps the last rows, marks them stale with the cause and the fix, and counts as an attempt', async () => {
    const { cache, calls, advance } = setup([Promise.resolve(payload('s1')), Promise.reject(new RemoteError('unreachable', 'asleep', 'machine wake a'))]);
    await cache.refresh('a');
    advance(MIN_PEER_INTERVAL_MS);
    const failed = await cache.refresh('a');
    expect(failed).toMatchObject({ state: 'failed', stale: true, failure: { code: 'unreachable', fix: 'machine wake a' } });
    expect(failed.sessions).toHaveLength(1);
    await cache.refresh('a');
    expect(calls).toHaveLength(2);
  });

  it('a peer that never answered has no rows and is not stale; an unexpected error is reported as such', async () => {
    const { cache } = setup([Promise.reject(new Error('boom'))]);
    const snapshot = await cache.refresh('a');
    expect(snapshot).toMatchObject({ state: 'failed', stale: false, sessions: [], failure: { code: 'unexpected' } });
    expect(snapshot.failure?.message).toBe('boom');
  });

  it('an explicit action lifts the interval; peers are independent', async () => {
    const { cache, calls } = setup([Promise.resolve(payload('s1')), Promise.resolve(payload('b1')), Promise.resolve(payload('s2'))]);
    await cache.refresh('a');
    await cache.refresh('b');
    cache.invalidate('a');
    await cache.refresh('a');
    expect(calls).toEqual(['a', 'b', 'a']);
  });
});
