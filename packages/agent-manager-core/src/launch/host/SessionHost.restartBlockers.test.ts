import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { removeDir } from '../../testing/testFixtures.js';
import { SessionHost } from './SessionHost.js';
import type { HcLauncherLike } from './SessionHost.js';

// What the daemon asks before it restarts itself (D65): which sessions a restart would end, and whether a start is under way.
const FAKE_CLAUDE = fileURLToPath(new URL('../testSupport/fakeClaude.mjs', import.meta.url));

const hosts: SessionHost[] = [];
const dirs: string[] = [];

afterEach(async () => {
  for (const host of hosts.splice(0)) {
    await host.shutdown();
  }
  for (const dir of dirs.splice(0)) {
    removeDir(dir);
  }
});

const hcStub: HcLauncherLike = {
  launch: (request) => Promise.resolve({ address: 't7', name: request.name, cwd: request.cwd, session: { sessionId: 'hhhhhhhh-0000-4000-8000-000000000001', pid: 1, alive: true } as never, linkedAfterMs: 5 }),
};

async function setup(): Promise<{ host: SessionHost; cwd: string }> {
  const root = mkdtempSync(join(tmpdir(), 'agent-manager-blockers-'));
  dirs.push(root);
  const cwd = join(root, 'project');
  mkdirSync(cwd, { recursive: true });
  const host = new SessionHost({ configDir: join(root, 'config'), claude: { command: process.execPath, commandArgs: [FAKE_CLAUDE] }, closeTimeoutMs: 3000, hcLauncher: hcStub });
  hosts.push(host);
  await host.init();
  return { host, cwd };
}

describe('SessionHost.restartBlockers', () => {
  it('nothing owned: no blocker', async () => {
    const { host } = await setup();
    expect(host.restartBlockers()).toEqual({ liveWeb: 0, inFlight: 0 });
  });

  it('a live stream-json (Web) session blocks; an hc session does not (it survives a daemon restart)', async () => {
    const { host, cwd } = await setup();
    await host.launch({ hostKind: 'hc', cwd });
    expect(host.restartBlockers()).toEqual({ liveWeb: 0, inFlight: 0 });
    await host.launch({ hostKind: 'stream-json', cwd });
    expect(host.restartBlockers()).toEqual({ liveWeb: 1, inFlight: 0 });
  });

  it('a stopped Web session no longer blocks', async () => {
    const { host, cwd } = await setup();
    const view = await host.launch({ hostKind: 'stream-json', cwd });
    await host.stop(view.id);
    expect(host.restartBlockers().liveWeb).toBe(0);
  });

  it('a launch under way counts as in flight, synchronously after the call', async () => {
    const { host, cwd } = await setup();
    const pending = host.launch({ hostKind: 'stream-json', cwd });
    expect(host.restartBlockers().inFlight).toBeGreaterThan(0);
    await pending;
    expect(host.restartBlockers()).toEqual({ liveWeb: 1, inFlight: 0 });
  });
});
