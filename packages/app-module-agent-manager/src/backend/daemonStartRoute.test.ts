import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { cliBundlePath } from '@wadeck-app/agent-manager-core';
import { DaemonError } from './daemon/daemonApi.js';
import type { DaemonApi } from './daemon/daemonApi.js';
import type { SpawnRequest, StartedChild } from './daemonStart.js';
import { makeModule } from './testKit.js';

let configDir: string;
let bundle: string;
let up: boolean;
let spawned: SpawnRequest[];
let nextChild: () => StartedChild;

const notRunning = new DaemonError('not-running', 'daemon-not-running', 'the agent-manager daemon is not running', 'start it');
const daemon = {
  status: async () => {
    if (!up) {
      throw notRunning;
    }
    return { pid: 1 };
  },
} as unknown as DaemonApi;

const module = (): ReturnType<typeof makeModule> =>
  makeModule({
    options: {
      daemon,
      daemonStart: {
        configDir: () => configDir,
        waitMs: 400,
        pollMs: 5,
        now: () => new Date('2026-12-11T10:00:00Z'),
        spawnDaemon: (request) => {
          spawned.push(request);
          return nextChild();
        },
      },
    },
  });

const writeRecord = (over: Record<string, unknown> = {}): void => writeFileSync(cliBundlePath(configDir), JSON.stringify({ node: process.execPath, bundle, version: '1.0.0', ...over }));

beforeEach(() => {
  configDir = mkdtempSync(join(tmpdir(), 'daemon-start-'));
  mkdirSync(join(configDir, 'npm'));
  bundle = join(configDir, 'npm', 'agent-manager.cjs');
  writeFileSync(bundle, '');
  up = false;
  spawned = [];
  // The default fake: a child that comes up (the daemon answers) and never exits.
  nextChild = () => {
    up = true;
    return { pid: 4242, exited: new Promise(() => undefined) };
  };
});

describe('POST /daemon/start (D78, T-35)', () => {
  it('is registered as a not-sensitive write route and CSRF-guarded', async () => {
    const m = module();
    expect(m.registered.find((route) => route.key === 'POST /daemon/start')?.effect).toBeUndefined();
    const refused = await m.call('POST', '/daemon/start', { headers: { 'sec-fetch-site': undefined } });
    expect(refused.status).toBe(403);
    expect(spawned).toEqual([]);
  });

  it('a missing cli-bundle.json is cli-bundle-unknown (409) with the register fix and the manual command, and nothing is spawned', async () => {
    const answer = await module().call('POST', '/daemon/start');
    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'cli-bundle-unknown' } });
    expect(answer.body.error.hint).toContain('run: agent-manager cli register, then try again');
    expect(answer.body.error.hint).toContain('agent-manager start --detach');
    expect(spawned).toEqual([]);
  });

  it('its refusal also has the top-level "message. hint" the shell fetcher throws (the page runs it as the $actions handler startDaemon), next to the nested error', async () => {
    const answer = await module().call('POST', '/daemon/start');
    const { message, hint } = answer.body.error as { message: string; hint: string };
    expect(answer.body.message).toBe(`${message}. ${hint}`);
  });

  it.each([
    ['a file that is not JSON', (): void => writeFileSync(cliBundlePath(configDir), 'nope')],
    ['a bundle named otherwise', (): void => writeRecord({ bundle: process.execPath })],
    ['a bundle that does not exist', (): void => writeRecord({ bundle: join(configDir, 'gone', 'agent-manager.cjs') })],
  ])('%s is cli-bundle-invalid (409), never spawned', async (_label, setup) => {
    setup();
    const answer = await module().call('POST', '/daemon/start');
    expect(answer.status).toBe(409);
    expect(answer.body.error.code).toBe('cli-bundle-invalid');
    expect(spawned).toEqual([]);
  });

  it('a daemon that already runs answers ok with alreadyRunning and spawns nothing (even without cli-bundle.json)', async () => {
    up = true;
    const answer = await module().call('POST', '/daemon/start');
    expect(answer).toEqual({ status: 200, body: { ok: true, started: false, alreadyRunning: true } });
    expect(spawned).toEqual([]);
  });

  it('starts `node <bundle> start` with a fixed command line, the log file of the day, and answers pid and log file', async () => {
    writeRecord();
    const answer = await module().call('POST', '/daemon/start');
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({ ok: true, started: true, alreadyRunning: false, pid: 4242, logFile: join(configDir, 'logs', 'daemon-2026-12-11.log') });
    expect(spawned).toHaveLength(1);
    expect(spawned[0]).toMatchObject({ node: process.execPath, args: [bundle, 'start'], logFile: join(configDir, 'logs', 'daemon-2026-12-11.log') });
    expect(spawned[0]?.env['LAUNCHER_BUNDLE_OVERRIDE']).toBe(bundle);
  });

  it('takes nothing from the request: a body is refused, the command line stays fixed', async () => {
    writeRecord();
    const answer = await module().call('POST', '/daemon/start', { body: { bundle: 'evil.exe', args: ['x'] } });
    expect(answer.status).toBe(400);
    expect(spawned).toEqual([]);
  });

  it('a daemon that exits while starting is daemon-start-failed (502) with the log file and the manual command', async () => {
    writeRecord();
    nextChild = () => ({ pid: 7, exited: Promise.resolve({ code: 1, signal: null }) });
    const answer = await module().call('POST', '/daemon/start');
    expect(answer.status).toBe(502);
    expect(answer.body.error.code).toBe('daemon-start-failed');
    const { message, hint } = answer.body.error as { message: string; hint: string };
    expect(message).toContain('exit code 1');
    expect(hint).toContain(join(configDir, 'logs', 'daemon-2026-12-11.log'));
    expect(hint).toContain('agent-manager start --detach');
  });

  it('a spawn that throws is daemon-start-failed, with the cause', async () => {
    writeRecord();
    nextChild = () => {
      throw new Error('spawn ENOENT');
    };
    const answer = await module().call('POST', '/daemon/start');
    expect(answer.status).toBe(502);
    expect(answer.body.error).toMatchObject({ code: 'daemon-start-failed', message: expect.stringContaining('spawn ENOENT') });
  });

  it('a daemon that never answers is daemon-start-timeout, with the pid and the log file', async () => {
    writeRecord();
    nextChild = () => ({ pid: 99, exited: new Promise(() => undefined) });
    const answer = await module().call('POST', '/daemon/start');
    expect(answer.status).toBe(502);
    expect(answer.body.error.code).toBe('daemon-start-timeout');
    const { message, hint } = answer.body.error as { message: string; hint: string };
    expect(message).toContain('pid 99');
    expect(hint).toContain('daemon-2026-12-11.log');
  });

  it('concurrent clicks share ONE start: one spawn, the same result for all', async () => {
    writeRecord();
    const m = module();
    const answers = await Promise.all([m.call('POST', '/daemon/start'), m.call('POST', '/daemon/start'), m.call('POST', '/daemon/start')]);
    expect(spawned).toHaveLength(1);
    for (const answer of answers) {
      expect(answer.status).toBe(200);
    }
    // At least two of the three joined the first start: none was a second spawn.
    expect(answers.filter((answer) => answer.body.started === true).length).toBeGreaterThanOrEqual(1);
  });

  it('after a failed start the next click starts again (the in-flight result is not kept)', async () => {
    writeRecord();
    const m = module();
    nextChild = () => ({ pid: 7, exited: Promise.resolve({ code: 1, signal: null }) });
    expect((await m.call('POST', '/daemon/start')).status).toBe(502);
    nextChild = () => {
      up = true;
      return { pid: 8, exited: new Promise(() => undefined) };
    };
    const second = await m.call('POST', '/daemon/start');
    expect(second.status).toBe(200);
    expect(spawned).toHaveLength(2);
  });
});
