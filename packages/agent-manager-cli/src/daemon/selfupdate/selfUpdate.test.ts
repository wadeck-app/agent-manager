import { describe, expect, it } from 'vitest';
import { createSelfUpdate, LOOP_GUARD_MAX, LOOP_GUARD_WINDOW_MS } from './selfUpdate.js';
import type { RestartAttempt, SelfUpdateOptions } from './selfUpdate.js';

// The self-restart watcher (D65), on fakes only: no real spawn, no timer, no file. The real runtime wiring is covered in runtime.selfRestart.test.ts.

interface Rig {
  options: SelfUpdateOptions;
  logs: string[];
  spawned: number;
  stopped: number;
  history: RestartAttempt[];
  set: { installed: () => string; liveWeb: number; inFlight: number; clock: number; spawnFails: string | null; exitsAtOnce: boolean };
  tick: () => Promise<void>;
  timers: { ms: number; cancelled: boolean }[];
}

function rig(overrides: Partial<SelfUpdateOptions> = {}): Rig {
  const state: Rig['set'] = { installed: () => '2026.12.7-10', liveWeb: 0, inFlight: 0, clock: 1_000_000, spawnFails: null, exitsAtOnce: false };
  const logs: string[] = [];
  const timers: Rig['timers'] = [];
  let scheduled: (() => void) | undefined;
  const r: Rig = {
    logs,
    spawned: 0,
    stopped: 0,
    history: [],
    set: state,
    timers,
    tick: async () => {
      scheduled?.();
      // let the async check settle
      await new Promise((resolve) => setImmediate(resolve));
      await new Promise((resolve) => setImmediate(resolve));
    },
    options: undefined as never,
  };
  r.options = {
    enabled: true,
    daemonVersion: '2026.12.6-5',
    readInstalledVersion: () => state.installed(),
    blockers: () => ({ liveWeb: state.liveWeb, inFlight: state.inFlight }),
    spawnReplacement: () => {
      if (state.spawnFails !== null) {
        throw new Error(state.spawnFails);
      }
      r.spawned++;
      return { pid: 4242, exited: state.exitsAtOnce ? Promise.resolve({ code: 1, signal: null }) : new Promise(() => undefined) };
    },
    stopSelf: () => {
      r.stopped++;
      return Promise.resolve();
    },
    history: { read: () => r.history, record: (attempt) => void r.history.push(attempt) },
    now: () => state.clock,
    log: (text) => void logs.push(text),
    schedule: (fn, ms) => {
      scheduled = fn;
      const timer = { ms, cancelled: false };
      timers.push(timer);
      return () => {
        timer.cancelled = true;
      };
    },
    spawnGraceMs: 0,
    ...overrides,
  };
  return r;
}

describe('createSelfUpdate', () => {
  it('checks every 60 s (the timer is injectable)', () => {
    const r = rig();
    const watcher = createSelfUpdate(r.options);
    watcher.start();
    expect(r.timers).toEqual([{ ms: 60_000, cancelled: false }]);
    watcher.stop();
    expect(r.timers[0]!.cancelled).toBe(true);
  });

  it('same version: nothing happens, said once in the log', async () => {
    const r = rig({ daemonVersion: '2026.12.7-10' });
    const watcher = createSelfUpdate(r.options);
    await watcher.checkNow();
    await watcher.checkNow();
    expect(r.spawned).toBe(0);
    expect(r.logs.filter((line) => line.includes('up to date'))).toHaveLength(1);
    expect(watcher.state()).toEqual({ enabled: true, pending: false, waitingFor: 0, starting: 0, failure: null });
  });

  it('a dev build on either side never restarts', async () => {
    for (const [daemonVersion, installed] of [
      ['0.0.0-local', '2026.12.7-10'],
      ['2026.12.6-5', '0.0.0-dev'],
    ] as const) {
      const r = rig({ daemonVersion });
      r.set.installed = () => installed;
      await createSelfUpdate(r.options).checkNow();
      expect(r.spawned).toBe(0);
      expect(r.stopped).toBe(0);
    }
  });

  it('stale and nothing live: spawns the replacement first, then stops itself gracefully, and logs each decision with both versions', async () => {
    const r = rig();
    const order: string[] = [];
    const base = r.options;
    const watcher = createSelfUpdate({
      ...base,
      spawnReplacement: () => {
        order.push('spawn');
        return base.spawnReplacement();
      },
      stopSelf: () => {
        order.push('stop');
        return base.stopSelf();
      },
    });
    await watcher.checkNow();
    expect(order).toEqual(['spawn', 'stop']);
    const text = r.logs.join('\n');
    expect(text).toContain('2026.12.6-5');
    expect(text).toContain('2026.12.7-10');
    expect(text).toMatch(/stale/);
    expect(text).toMatch(/restarting/);
    expect(text).toMatch(/replacement.*4242/);
    expect(r.history).toEqual([{ at: 1_000_000, from: '2026.12.6-5', to: '2026.12.7-10' }]);
  });

  it('a live Web session: waits, remembers the pending restart, exposes how many, restarts when it ends', async () => {
    const r = rig();
    r.set.liveWeb = 2;
    const watcher = createSelfUpdate(r.options);
    await watcher.checkNow();
    await watcher.checkNow();
    expect(r.spawned).toBe(0);
    expect(watcher.state()).toMatchObject({ enabled: true, pending: true, waitingFor: 2, starting: 0, failure: null });
    expect(r.logs.filter((line) => line.includes('waiting for 2 live Web session(s)'))).toHaveLength(1);
    r.set.liveWeb = 1;
    await watcher.checkNow();
    expect(watcher.state().waitingFor).toBe(1);
    expect(r.logs.filter((line) => line.includes('waiting for'))).toHaveLength(2);
    r.set.liveWeb = 0;
    await watcher.checkNow();
    expect(r.spawned).toBe(1);
    expect(r.stopped).toBe(1);
  });

  it('a start or a switch in flight waits too, with its own count', async () => {
    const r = rig();
    r.set.inFlight = 1;
    const watcher = createSelfUpdate(r.options);
    await watcher.checkNow();
    expect(r.spawned).toBe(0);
    expect(watcher.state()).toMatchObject({ pending: true, waitingFor: 0, starting: 1 });
    expect(r.logs.join('\n')).toContain('start or switch in progress');
  });

  it('disabled: only reports (D62 behaviour), says it is off in the log once, never reads the installed version', async () => {
    const r = rig({
      enabled: false,
      readInstalledVersion: () => {
        throw new Error('must not be read');
      },
    });
    const watcher = createSelfUpdate(r.options);
    watcher.start();
    await watcher.checkNow();
    expect(r.timers).toEqual([]);
    expect(r.spawned).toBe(0);
    expect(watcher.state()).toEqual({ enabled: false, pending: false, waitingFor: 0, starting: 0, failure: null });
    expect(r.logs.join('\n')).toContain('off (daemonSelfRestart: false in config.yml)');
  });

  it('a spawn that throws: the daemon keeps running, the failure is loud and carries the fix, no second attempt for this installed version', async () => {
    const r = rig();
    r.set.spawnFails = 'spawn EACCES';
    const watcher = createSelfUpdate(r.options);
    await watcher.checkNow();
    expect(r.stopped).toBe(0);
    expect(watcher.state().failure).toMatch(/spawn EACCES.*agent-manager stop.*agent-manager start --detach/s);
    expect(r.logs.join('\n')).toMatch(/error: .*spawn EACCES/);
    r.set.spawnFails = null;
    await watcher.checkNow();
    expect(r.spawned).toBe(0);
    expect(r.logs.join('\n')).toMatch(/no second attempt for 2026\.12\.7-10/);
  });

  it('a replacement that ends at once: the daemon keeps running and says why', async () => {
    const r = rig();
    r.set.exitsAtOnce = true;
    const watcher = createSelfUpdate(r.options);
    await watcher.checkNow();
    expect(r.stopped).toBe(0);
    expect(watcher.state().failure).toMatch(/replacement \(pid 4242\) exited at once \(exit code 1\)/);
  });

  it('a newer installed version later gets its own attempt after a failure', async () => {
    const r = rig();
    r.set.spawnFails = 'boom';
    const watcher = createSelfUpdate(r.options);
    await watcher.checkNow();
    r.set.spawnFails = null;
    r.set.installed = () => '2026.12.7-11';
    await watcher.checkNow();
    expect(r.spawned).toBe(1);
  });

  it('loop guard: 3 restarts within 30 minutes (any version) stop the attempts and say so', async () => {
    const r = rig();
    r.history = Array.from({ length: LOOP_GUARD_MAX }, (_, index) => ({ at: r.set.clock - 1000 * (index + 1), from: 'a', to: 'b' }));
    const watcher = createSelfUpdate(r.options);
    await watcher.checkNow();
    expect(r.spawned).toBe(0);
    expect(watcher.state().failure).toMatch(/3 restarts in the last 30 minutes.*self-restart\.json/s);
  });

  it('loop guard: attempts older than the window do not count', async () => {
    const r = rig();
    r.history = Array.from({ length: LOOP_GUARD_MAX }, () => ({ at: r.set.clock - LOOP_GUARD_WINDOW_MS - 1, from: 'a', to: 'b' }));
    await createSelfUpdate(r.options).checkNow();
    expect(r.spawned).toBe(1);
  });

  it('an unreadable restart history: no restart, a visible failure naming the cause (the guard cannot work)', async () => {
    const r = rig({
      history: {
        read: () => {
          throw new Error('self-restart.json is not valid JSON');
        },
        record: () => undefined,
      },
    });
    const watcher = createSelfUpdate(r.options);
    await watcher.checkNow();
    expect(r.spawned).toBe(0);
    expect(watcher.state().failure).toContain('self-restart.json is not valid JSON');
  });

  it('the installed version cannot be read: said in the state, no restart; later checks retry', async () => {
    const r = rig();
    r.set.installed = () => {
      throw new Error('no manifest');
    };
    const watcher = createSelfUpdate(r.options);
    await watcher.checkNow();
    expect(r.spawned).toBe(0);
    expect(watcher.state().failure).toMatch(/installed version cannot be read \(no manifest\)/);
    r.set.installed = () => '2026.12.7-10';
    await watcher.checkNow();
    expect(r.spawned).toBe(1);
    expect(watcher.state().failure).toBeNull();
  });

  it('a timer tick runs the check', async () => {
    const r = rig();
    r.set.liveWeb = 1;
    const watcher = createSelfUpdate(r.options);
    watcher.start();
    await r.tick();
    expect(watcher.state().pending).toBe(true);
  });
});
