import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { removeTempDir } from '../testing/testHelpers.js';
import { cleanupDaemons, startTestDaemon } from './daemonTestKit.js';
import { createControlClient } from './daemonClient.js';
import { fileRestartHistory } from './selfupdate/selfUpdate.js';
import type { RestartAttempt, SelfUpdateOptions } from './selfupdate/selfUpdate.js';

// The daemon wiring of the self-restart (D65): a real runtime on port 0 with the fake claude; the replacement spawn is a fake (no detached process is ever started here).

afterEach(cleanupDaemons);

interface Fake {
  spawned: number;
  attempts: RestartAttempt[];
  options: Pick<SelfUpdateOptions, 'enabled' | 'readInstalledVersion' | 'spawnReplacement' | 'history' | 'spawnGraceMs'>;
}

function fake(overrides: Partial<Fake['options']> = {}): Fake {
  const state: Fake = {
    spawned: 0,
    attempts: [],
    options: {
      enabled: true,
      readInstalledVersion: () => '2026.12.7-10',
      spawnReplacement: () => {
        state.spawned++;
        return { pid: 4242, exited: new Promise(() => undefined) };
      },
      history: { read: () => state.attempts, record: (attempt) => void state.attempts.push(attempt) },
      spawnGraceMs: 0,
      ...overrides,
    },
  };
  return state;
}

describe('the daemon self-restart (D65)', () => {
  it('without the option the status says the self-restart is off, never silence', async () => {
    const daemon = await startTestDaemon();
    expect((await daemon.call('GET', '/status')).body.selfRestart).toEqual({ enabled: false, pending: false, waitingFor: 0, starting: 0, failure: null });
  });

  it('a live Web session: the status (API and control) says it waits for 1; nothing is spawned', async () => {
    const f = fake();
    const daemon = await startTestDaemon({ version: '2026.12.6-5', selfRestart: f.options });
    expect((await daemon.call('POST', '/sessions/launch', { hostKind: 'stream-json', cwd: daemon.project, model: 'haiku' })).status).toBe(201);
    await daemon.runtime.selfUpdate.checkNow();
    expect(f.spawned).toBe(0);
    const expected = { enabled: true, pending: true, waitingFor: 1, starting: 0, failure: null };
    expect((await daemon.call('GET', '/status')).body.selfRestart).toEqual(expected);
    expect((await createControlClient(daemon.configDir).send('status')).selfRestart).toEqual(expected);
    expect(daemon.logs.join('\n')).toContain('waiting for 1 live Web session(s)');
  });

  it('no Web session live: spawns the replacement, then runs the graceful stop (done resolves, port file removed, audit and state written)', async () => {
    const f = fake();
    const daemon = await startTestDaemon({ version: '2026.12.6-5', selfRestart: f.options });
    const launched = await daemon.call('POST', '/sessions/launch', { hostKind: 'stream-json', cwd: daemon.project, model: 'haiku' });
    await daemon.call('POST', `/sessions/${launched.body.session.id as string}/stop`);
    await daemon.runtime.selfUpdate.checkNow();
    expect(f.spawned).toBe(1);
    expect(await daemon.runtime.done).toBe('command');
    expect(existsSync(join(daemon.configDir, 'config.port'))).toBe(false);
    expect(existsSync(join(daemon.configDir, 'owned-sessions.json'))).toBe(true);
    expect(daemon.logs.join('\n')).toMatch(/self-restart: replacement started \(pid 4242\)/);
  });

  it('a failing spawn: the daemon keeps answering and the status carries the failure with the fix', async () => {
    const f = fake({
      spawnReplacement: () => {
        throw new Error('spawn EACCES');
      },
    });
    const daemon = await startTestDaemon({ version: '2026.12.6-5', selfRestart: f.options });
    await daemon.runtime.selfUpdate.checkNow();
    const body = (await daemon.call('GET', '/status')).body;
    expect(body.selfRestart.failure).toMatch(/spawn EACCES.*agent-manager start --detach/s);
    expect(body.selfRestart.pending).toBe(false);
    expect(daemon.logs.join('\n')).toMatch(/self-restart: error: .*spawn EACCES/);
  });
});

describe('fileRestartHistory', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) {
      removeTempDir(dir);
    }
  });
  const folder = (): string => {
    const dir = mkdtempSync(join(tmpdir(), 'agent-manager-selfrestart-'));
    dirs.push(dir);
    return join(dir, 'config');
  };

  it('missing file: empty; record then read; old entries are dropped on write', () => {
    const configDir = folder();
    const history = fileRestartHistory(configDir);
    expect(history.read()).toEqual([]);
    history.record({ at: 1000, from: 'a', to: 'b' });
    history.record({ at: 1000 + 31 * 60_000, from: 'b', to: 'c' });
    expect(history.read()).toEqual([{ at: 1000 + 31 * 60_000, from: 'b', to: 'c' }]);
  });

  it('a corrupt file throws with its path, never read as empty', () => {
    const configDir = folder();
    mkdirSync(configDir, { recursive: true });
    writeFileSync(join(configDir, 'self-restart.json'), '{"attempts": [');
    expect(() => fileRestartHistory(configDir).read()).toThrow(/self-restart\.json is not valid JSON/);
    writeFileSync(join(configDir, 'self-restart.json'), '{"nope": 1}');
    expect(() => fileRestartHistory(configDir).read()).toThrow(/no valid "attempts" list/);
    expect(readFileSync(join(configDir, 'self-restart.json'), 'utf8')).toBe('{"nope": 1}');
  });
});
