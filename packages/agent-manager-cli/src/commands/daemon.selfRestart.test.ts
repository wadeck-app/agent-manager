import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Options } from '../framework/args.js';
import type { Context } from '../framework/command.js';
import { createControlClient } from '../daemon/daemonClient.js';
import { cleanupDaemons, startTestDaemon } from '../daemon/daemonTestKit.js';
import { installedVersionOnDisk } from '../daemon/installedVersionOnDisk.js';
import type { DaemonRuntime, DaemonRuntimeOptions } from '../daemon/runtime.js';
import { EXIT } from '../framework/exitCodes.js';
import { type Harness, makeHarness, removeTempDir } from '../testing/testHelpers.js';
import { DEFAULT_DAEMON_DEPS, REPLACES_PID_ENV, createDaemonCommands, statusLines } from './daemon.js';
import type { DaemonCommandDeps } from './daemon.js';

// Self-restart after an update (D65): status line, config switch, the replacement start. Real detached processes are never started here (spawnDetached is a fake).

const ANY_PORT = { AGENT_MANAGER_DAEMON_PORT: '0' };

let h: Harness;
beforeEach(() => {
  h = makeHarness();
});
afterEach(async () => {
  await cleanupDaemons();
  h.cleanup();
});

function context(env: NodeJS.ProcessEnv = {}, options: Record<string, boolean> = {}): Context {
  return {
    io: { out: () => undefined, err: () => undefined },
    env: { ...h.env, ...ANY_PORT, ...env },
    cwd: h.configDir,
    configDir: h.configDir,
    options: new Options(new Map(Object.entries(options))),
    log: { outcome: () => undefined },
  };
}

const state = (extra: Partial<{ enabled: boolean; pending: boolean; waitingFor: number; starting: number; failure: string | null }> = {}) => ({ enabled: true, pending: false, waitingFor: 0, starting: 0, failure: null, ...extra });

describe('status: restart on update', () => {
  async function statusOf(selfRestart: ReturnType<typeof state>): Promise<{ lines: string[]; json: any }> {
    // A daemon whose watcher is told what to say: the state is real, the watcher is driven through its options.
    const daemon = await startTestDaemon({ configDir: h.configDir, version: '2026.12.6-5' });
    const original = daemon.runtime.selfUpdate.state;
    daemon.runtime.selfUpdate.state = () => selfRestart;
    const result = await createDaemonCommands().status.run(context(), []);
    daemon.runtime.selfUpdate.state = original;
    return { lines: result.lines, json: result.json };
  }

  it('on', async () => {
    const result = await statusOf(state());
    expect(result.lines).toContain('  restart on update: on');
    expect(result.json.selfRestart).toEqual(state());
  });

  it('on, waiting for N live Web sessions', async () => {
    const result = await statusOf(state({ pending: true, waitingFor: 2 }));
    expect(result.lines).toContain('  restart on update: on, waiting for 2 live Web session(s)');
    expect(result.json.selfRestart).toMatchObject({ pending: true, waitingFor: 2 });
  });

  it('waiting for a start in progress only', async () => {
    const result = await statusOf(state({ pending: true, starting: 1 }));
    expect(result.lines).toContain('  restart on update: on, waiting for 1 start or switch in progress');
  });

  it('off (config)', async () => {
    const result = await statusOf(state({ enabled: false }));
    expect(result.lines).toContain('  restart on update: off (config: daemonSelfRestart: false)');
  });

  it('a failure is a WARNING line with the reason and the fix, the exit stays 0', async () => {
    const result = await statusOf(state({ failure: 'the replacement daemon could not be started (spawn EACCES). Fix: agent-manager start --detach' }));
    expect(result.lines).toContain('  WARNING: restart on update failed: the replacement daemon could not be started (spawn EACCES). Fix: agent-manager start --detach');
  });

  it('a daemon that predates the feature says so (never silence)', () => {
    const lines = statusLines({ pid: 1, startedAt: 0, uptimeMs: 0, owned: { total: 0, live: 0, idle: 0, running: 0, requiresAction: 0, exited: 0, interrupted: 0, unobserved: 0 }, leftovers: 0, stopping: false, version: 'x', port: 1, apiPort: 2, configDir: 'c' } as never);
    expect(lines).toContain('  restart on update: unknown (this daemon predates the feature: restart it once by hand, agent-manager stop then agent-manager start --detach)');
  });
});

describe('start: the daemonSelfRestart switch and the production wiring', () => {
  it('an invalid value stops the start with the file, the line and the fix (exit 1), nothing listens', async () => {
    writeFileSync(join(h.configDir, 'config.yml'), 'autoUpdate: false\ndaemonSelfRestart: maybe\n');
    const result = await h.cli(['start'], { env: ANY_PORT });
    expect(result.code).toBe(EXIT.failure);
    expect(result.err).toContain('daemonSelfRestart must be true or false, got "maybe"');
    expect(result.err).toContain('Fix:');
    expect(await createControlClient(h.configDir).isRunning()).toBe(false);
  });

  it('false in config.yml: the running daemon reports "off (config...)"', async () => {
    writeFileSync(join(h.configDir, 'config.yml'), 'autoUpdate: false\ndaemonSelfRestart: false\n');
    const started = h.cli(['start'], { env: ANY_PORT });
    const client = createControlClient(h.configDir);
    for (let attempt = 0; attempt < 200 && !(await client.isRunning()); attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    const status = await h.cli(['status']);
    expect(status.out).toContain('restart on update: off (config: daemonSelfRestart: false)');
    await h.cli(['stop']);
    await started;
  });

  it('default: on', async () => {
    const started = h.cli(['start'], { env: ANY_PORT });
    const client = createControlClient(h.configDir);
    for (let attempt = 0; attempt < 200 && !(await client.isRunning()); attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect((await h.cli(['status'])).out).toContain('restart on update: on');
    await h.cli(['stop']);
    await started;
  });

  describe('with a fake runtime', () => {
    const FAKE_RUNTIME = { port: 1, apiPort: 2, pid: 3, init: { interrupted: [], leftovers: [] }, done: Promise.resolve('command') } as unknown as DaemonRuntime;

    function deps(overrides: Partial<DaemonCommandDeps>): { deps: DaemonCommandDeps; runtimeOptions: DaemonRuntimeOptions[] } {
      const runtimeOptions: DaemonRuntimeOptions[] = [];
      return {
        runtimeOptions,
        deps: {
          ...DEFAULT_DAEMON_DEPS,
          pollMs: 10,
          stopWaitMs: 200,
          startDaemon: (options) => {
            runtimeOptions.push(options);
            return Promise.resolve(FAKE_RUNTIME);
          },
          ...overrides,
        },
      };
    }

    it('the spawner of the replacement is the detached start with a marker naming this daemon, a log in the config folder, and the installed version comes from the disk', async () => {
      const spawned: { env: NodeJS.ProcessEnv; cwd: string; logFile: string }[] = [];
      const { deps: d, runtimeOptions } = deps({
        installedVersionOnDisk: () => '2026.12.7-10',
        spawnDetached: (options) => {
          spawned.push(options);
          return { pid: 77, exited: new Promise(() => undefined) };
        },
      });
      await createDaemonCommands(d).start.run(context(), []);
      const selfRestart = runtimeOptions[0]?.selfRestart;
      expect(selfRestart?.enabled).toBe(true);
      expect(selfRestart?.readInstalledVersion()).toBe('2026.12.7-10');
      const child = selfRestart?.spawnReplacement();
      expect(child?.pid).toBe(77);
      expect(spawned).toHaveLength(1);
      expect(spawned[0]?.env[REPLACES_PID_ENV]).toBe(String(process.pid));
      expect(spawned[0]?.logFile).toContain(join(h.configDir, 'logs', 'daemon-'));
    });

    it('a replacement start (marker set) does not stop at "already running": it waits for the old pid to end, then starts, and the marker does not reach the daemon', async () => {
      // A real daemon runs: the plain start would say "already running".
      await startTestDaemon({ configDir: h.configDir });
      let alive = 3;
      const { deps: d, runtimeOptions } = deps({ pidAlive: () => alive-- > 0 });
      const env = { [REPLACES_PID_ENV]: '99999' };
      const ctx = context(env);
      const result = await createDaemonCommands(d).start.run(ctx, []);
      expect(runtimeOptions).toHaveLength(1);
      expect(alive).toBeLessThan(0);
      expect(result.lines[0]).toContain('agent-manager daemon stopped');
      expect(ctx.env[REPLACES_PID_ENV]).toBeUndefined();
    });

    it('an old daemon that does not end in time: warns on stderr and starts anyway (the kit startup lock and takeover then evict it)', async () => {
      await startTestDaemon({ configDir: h.configDir });
      const { deps: d, runtimeOptions } = deps({ pidAlive: () => true, stopWaitMs: 100 });
      const err: string[] = [];
      const ctx = { ...context({ [REPLACES_PID_ENV]: '99999' }), io: { out: () => undefined, err: (line: string) => void err.push(line) } };
      await createDaemonCommands(d).start.run(ctx, []);
      expect(runtimeOptions).toHaveLength(1);
      expect(err.join('\n')).toMatch(/pid 99999\) is still running after 0\.1 s.*takeover/s);
    });

    it('a marker that is not a pid is an explicit error', async () => {
      const { deps: d } = deps({});
      await expect(createDaemonCommands(d).start.run(context({ [REPLACES_PID_ENV]: 'abc' }), [])).rejects.toThrow(new RegExp(`${REPLACES_PID_ENV}.*"abc"`));
    });

    it('without the marker the plain start still stops at "already running"', async () => {
      await startTestDaemon({ configDir: h.configDir });
      const { deps: d, runtimeOptions } = deps({});
      const result = await createDaemonCommands(d).start.run(context(), []);
      expect(runtimeOptions).toHaveLength(0);
      expect(result.lines[0]).toContain('already running');
    });
  });
});

describe('installedVersionOnDisk', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) {
      removeTempDir(dir);
    }
  });

  function packageWith(manifest: string | undefined): string {
    const dir = mkdtempSync(join(tmpdir(), 'agent-manager-installed-'));
    dirs.push(dir);
    if (manifest !== undefined) {
      mkdirSync(join(dir, 'app-module'), { recursive: true });
      writeFileSync(join(dir, 'app-module', 'manifest.json'), manifest);
    }
    return dir;
  }

  it('reads the version of the packaged manifest next to the bundle', () => {
    expect(installedVersionOnDisk(packageWith('{"version":"2026.12.7-10"}'))).toBe('2026.12.7-10');
  });

  it('a missing or unreadable manifest throws with where it looked (the caller says it, no default)', () => {
    expect(() => installedVersionOnDisk(packageWith(undefined))).toThrow(/No app-module manifest found/);
    expect(() => installedVersionOnDisk(packageWith('{"nope":1}'))).toThrow(/has no "version" string/);
    expect(() => installedVersionOnDisk(packageWith('{broken'))).toThrow(/cannot read/);
  });
});
