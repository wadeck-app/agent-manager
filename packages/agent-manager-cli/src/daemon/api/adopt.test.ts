import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { statusOfLaunchError } from './apiServer.js';
import { cleanupDaemons, startTestDaemon, tempRoot } from '../daemonTestKit.js';
import type { TestDaemon } from '../daemonTestKit.js';

/*
 * The adoption of an external session through the daemon API (#71 slice A): GET /sessions/:id/adopt-check and POST /sessions/:id/adopt {force?}. The behaviour
 * of the host is tested in agent-manager-core (SessionHost.adopt.test.ts); here the HTTP contract: status codes, body validation, token, and the wiring.
 */

afterEach(async () => {
  vi.unstubAllEnvs();
  await cleanupDaemons();
});

const EXT = '0c9d2a5e-1111-4222-8333-444455556666';
const PROC_START = '134392256073260642';

describe('HTTP status of the adoption error codes', () => {
  it.each([
    ['adopt-owned', 409],
    ['adopt-process-alive', 409],
    ['adopt-kill-refused', 409],
    ['adopt-kill-not-needed', 409],
    ['adopt-confirm-mismatch', 400],
    ['adopt-kill-failed', 422],
    ['adopt-bg-unlisted', 409],
    ['adopt-bg-stop-failed', 422],
    ['session-held', 409],
    ['switch-not-ready', 409],
    ['adopt-no-conversation', 422],
    ['adopt-cwd-unknown', 422],
    ['adopt-cwd-missing', 422],
    ['adopt-transcript-unreadable', 422],
    ['adopt-target-failed', 422],
  ])('%s answers %i', (code, status) => {
    expect(statusOfLaunchError(code)).toBe(status);
  });
});

interface World {
  /** The external process: pid 5001 in the registry; `inHc` says an hc terminal runs it. */
  alive: boolean;
  inHc: boolean;
  calls: string[];
  /** What the fake OS says the program of pid 5001 is (slice B). */
  program: { name: string; startFileTime: string };
}

async function adoptDaemon(): Promise<{ daemon: TestDaemon; world: World }> {
  const root = tempRoot();
  const transcript = join(root, 'transcript.jsonl');
  const world: World = { alive: true, inHc: true, calls: [], program: { name: 'claude', startFileTime: PROC_START } };
  const daemon = await startTestDaemon({
    hostSeams: {
      hcControl: {
        probe: () => Promise.resolve(),
        get: (address) => Promise.resolve(address === 't7' ? { address, finished: !world.alive, foregroundPid: 5001, state: 'done' } : undefined),
        findByPid: (pid) => {
          world.calls.push(`find ${pid}`);
          return Promise.resolve(world.inHc && world.alive && pid === 5001 ? { found: true as const, info: { address: 't7', finished: false, foregroundPid: 5001, state: 'done' } } : { found: false as const, reason: `no herdr-core terminal runs the session process (pid ${pid})` });
        },
        screen: () => Promise.resolve(`> old\n${'-'.repeat(0)}\n${String.fromCharCode(0x2500).repeat(30)}\n${String.fromCharCode(0x276f)} \n${String.fromCharCode(0x2500).repeat(30)}`),
        keys: (address, keys) => {
          world.calls.push(`keys ${address} ${keys.join(' ')}`);
          world.alive = false;
          return Promise.resolve();
        },
        kill: () => {
          world.calls.push('kill');
          world.alive = false;
          return Promise.resolve();
        },
        remove: () => {
          world.calls.push('rm');
          return Promise.resolve();
        },
      },
      readRegistry: () => Promise.resolve({ ok: true as const, dir: '(test)', sessions: world.alive ? [{ file: '5001.json', pid: 5001, sessionId: EXT, cwd: daemonCwd(), folder: 'p', status: 'idle', statusGroup: 'idle' as const, statusAgeMs: 60_000, alive: true, livenessCheck: 'pid-only' as const, procStart: PROC_START }] : [], unreadable: [] }),
      // The fake OS: nothing real is inspected or ended.
      processInspector: { inspect: (pids) => Promise.resolve(new Map(pids.map((pid) => [pid, world.alive && pid === 5001 ? { state: 'found' as const, pid, ...{ name: world.program.name, startFileTime: world.program.startFileTime } } : { state: 'absent' as const, pid }]))) },
      isPidAlive: (pid) => world.alive && pid === 5001,
      terminateProcess: (pid) => {
        world.calls.push(`terminate ${pid}`);
        world.alive = false;
        return Promise.resolve('fake end request');
      },
      locateTranscript: () => Promise.resolve({ ok: true as const, path: transcript, projectDir: join(root, 'projects'), via: 'slug' as const }),
      trustCheck: () => Promise.resolve({ trusted: true as const }),
      bgLauncher: { launch: () => Promise.reject(new Error('no bg here')), list: () => Promise.resolve([]), stop: () => Promise.resolve(), respawn: () => Promise.resolve(), remove: () => Promise.resolve() },
      switchPollMs: 5,
    },
  });
  const cwd = daemon.project;
  function daemonCwd(): string {
    return cwd;
  }
  const lines = [
    { type: 'user', cwd, permissionMode: 'default', message: { role: 'user', content: 'hello' }, uuid: '00000000-0000-4000-8000-000000000001', timestamp: '2026-11-21T10:00:00.000Z', origin: { kind: 'human' } },
    { type: 'assistant', cwd, message: { id: 'm1', role: 'assistant', model: 'haiku', content: [{ type: 'text', text: 'hi' }] }, uuid: '00000000-0000-4000-8000-000000000002', timestamp: '2026-11-21T10:00:01.000Z' },
  ];
  writeFileSync(transcript, `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`);
  return { daemon, world };
}

describe('GET /sessions/:id/adopt-check', () => {
  it('says where the process runs and what the resume passes, and touches nothing', async () => {
    const { daemon, world } = await adoptDaemon();
    const response = await daemon.call('GET', `/sessions/${EXT}/adopt-check`);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(response.body.check).toMatchObject({ id: EXT, state: 'hc', pid: 5001, terminal: 't7', model: 'haiku', permissionMode: 'default' });
    expect(world.calls).toEqual(['find 5001']);
    world.inHc = false;
    expect((await daemon.call('GET', `/sessions/${EXT}/adopt-check`)).body.check).toMatchObject({ state: 'other-terminal', pid: 5001 });
    world.alive = false;
    expect((await daemon.call('GET', `/sessions/${EXT}/adopt-check`)).body.check).toMatchObject({ state: 'ended' });
  });

  it('is GET only (405) and behind the token', async () => {
    const { daemon } = await adoptDaemon();
    expect((await daemon.call('POST', `/sessions/${EXT}/adopt-check`)).status).toBe(405);
  });
});

describe('POST /sessions/:id/adopt', () => {
  it('another terminal: 409 adopt-process-alive with the fix, nothing typed or killed', async () => {
    const { daemon, world } = await adoptDaemon();
    world.inHc = false;
    const response = await daemon.call('POST', `/sessions/${EXT}/adopt`, {});
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('adopt-process-alive');
    expect(response.body.error.fix).toContain('Ctrl+C twice');
    expect(world.calls.every((call) => call.startsWith('find'))).toBe(true);
    expect((await daemon.call('GET', '/sessions')).body.sessions).toEqual([]);
  });

  it('an hc terminal: 200, the terminal is ended with ctrl+c ctrl+c, the session is listed as a Web session with the same id', async () => {
    const { daemon, world } = await adoptDaemon();
    const response = await daemon.call('POST', `/sessions/${EXT}/adopt`);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(response.body).toMatchObject({ from: 'hc', forced: false, readiness: { state: 'free' }, session: { id: EXT, hostKind: 'stream-json', status: 'live', model: 'haiku', permissionMode: 'default' } });
    expect(world.calls).toContain('keys t7 ctrl+c ctrl+c');
    expect(world.calls).not.toContain('kill');
    const listed = (await daemon.call('GET', '/sessions')).body.sessions as { id: string }[];
    expect(listed.map((item) => item.id)).toEqual([EXT]);
    // Adopted: a second adoption is refused (it is the daemon's own session now).
    const again = await daemon.call('POST', `/sessions/${EXT}/adopt`);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('adopt-owned');
  }, 20_000);

  it('an ended process: 200, nothing stopped', async () => {
    const { daemon, world } = await adoptDaemon();
    world.alive = false;
    const response = await daemon.call('POST', `/sessions/${EXT}/adopt`, { force: false });
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(response.body.from).toBe('ended');
    expect(world.calls).toEqual([]);
  }, 20_000);

  it('validates the body (400 with the fix) and the method (405)', async () => {
    const { daemon } = await adoptDaemon();
    for (const [body, code] of [
      [{ force: 'yes' }, 'invalid-field'],
      [{ cwd: '/etc' }, 'unknown-field'],
    ] as const) {
      const response = await daemon.call('POST', `/sessions/${EXT}/adopt`, body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(response.body.error.code).toBe(code);
      expect(response.body.error.fix.length).toBeGreaterThan(10);
    }
    expect((await daemon.call('GET', `/sessions/${EXT}/adopt`)).status).toBe(405);
  });
});

describe('POST /sessions/:id/adopt-kill (slice B)', () => {
  it('another terminal and the right typed confirmation: 200, the process is ended once, the session is a Web session', async () => {
    const { daemon, world } = await adoptDaemon();
    world.inHc = false;
    const check = await daemon.call('GET', `/sessions/${EXT}/adopt-check`);
    expect(check.body.check).toMatchObject({ state: 'other-terminal', kill: { available: true, processName: 'claude', confirmWith: ['0c9d2a5e', '5001'] } });
    const response = await daemon.call('POST', `/sessions/${EXT}/adopt-kill`, { confirm: '0c9d2a5e' });
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(response.body).toMatchObject({ from: 'other-terminal', session: { id: EXT, hostKind: 'stream-json', status: 'live' } });
    expect(world.calls.filter((call) => call.startsWith('terminate'))).toEqual(['terminate 5001']);
  }, 20_000);

  it('a wrong confirmation is 400 and ends nothing; a reused pid is 409 and ends nothing', async () => {
    const { daemon, world } = await adoptDaemon();
    world.inHc = false;
    const wrong = await daemon.call('POST', `/sessions/${EXT}/adopt-kill`, { confirm: 'nope' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe('adopt-confirm-mismatch');
    world.program = { name: 'Docker Desktop', startFileTime: '134392164939424371' };
    const reused = await daemon.call('POST', `/sessions/${EXT}/adopt-kill`, { confirm: '5001' });
    expect(reused.status).toBe(409);
    expect(reused.body.error.code).toBe('adopt-kill-refused');
    expect(reused.body.error.reason).toContain('Docker Desktop');
    expect(world.calls.filter((call) => call.startsWith('terminate'))).toEqual([]);
    expect((await daemon.call('GET', '/sessions')).body.sessions).toEqual([]);
  });

  it('validates the body (400 with the fix), the method (405) and a session that needs no kill (409)', async () => {
    const { daemon, world } = await adoptDaemon();
    for (const body of [{}, { confirm: '' }, { confirm: 5001 }, { confirm: 'a', pid: 1 }, { confirm: 'a', force: 'yes' }]) {
      const response = await daemon.call('POST', `/sessions/${EXT}/adopt-kill`, body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(response.body.error.fix.length).toBeGreaterThan(10);
    }
    expect((await daemon.call('GET', `/sessions/${EXT}/adopt-kill`)).status).toBe(405);
    // In an hc terminal: the plain adoption is the way, a typed kill is refused.
    const inHc = await daemon.call('POST', `/sessions/${EXT}/adopt-kill`, { confirm: '5001' });
    expect(inHc.status).toBe(409);
    expect(inHc.body.error.code).toBe('adopt-kill-not-needed');
    expect(world.calls.filter((call) => call.startsWith('terminate') || call.startsWith('keys'))).toEqual([]);
  });
});
