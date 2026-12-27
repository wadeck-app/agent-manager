import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { removeDir } from '../../testing/testFixtures.js';
import { LaunchError } from '../errors.js';
import type { HcToolLaunchRequest, HcToolLaunchResult } from '../external/HcLauncher.js';
import type { OtherTool } from '../tools/toolArgs.js';
import type { StoreQuery, ToolSessionFacts } from '../tools/toolSessionStores.js';
import { SessionHost } from './SessionHost.js';
import type { HcLauncherLike } from './SessionHost.js';
import { ownedStatePath, readOwnedState } from './stateFile.js';
import type { HostEvent } from './types.js';

/*
 * Slice 1 of #189 (T-29, D58, D59): OpenCode and Codex in an hc terminal, recorded WITHOUT a tool session id and linked later when the store shows exactly
 * one new session for the folder. No claude, no hc and no store of the machine is touched: the launcher and the store reader are fakes.
 */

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

interface World {
  now: number;
  nextTerminal: number;
  launches: HcToolLaunchRequest[];
  launchError: LaunchError | undefined;
  /** What the stores contain (the fake does the `since` and folder filtering the real readers do). */
  stored: ToolSessionFacts[];
  storeError: Error | undefined;
  finds: { tool: OtherTool; query: StoreQuery }[];
}

function fact(tool: OtherTool, id: string, cwd: string, startedAt: number): ToolSessionFacts {
  return { tool, id, cwd, startedAt, version: '1.0.0', source: `${tool}-store` };
}

async function setup(options: { configDir?: string } = {}): Promise<{ host: SessionHost; world: World; cwd: string; other: string; configDir: string; events: HostEvent[] }> {
  const root = mkdtempSync(join(tmpdir(), 'agent-manager-tool-'));
  dirs.push(root);
  const cwd = join(root, 'project');
  const other = join(root, 'other');
  mkdirSync(cwd);
  mkdirSync(other);
  const configDir = options.configDir ?? join(root, 'config');
  const world: World = { now: 1_000_000, nextTerminal: 1, launches: [], launchError: undefined, stored: [], storeError: undefined, finds: [] };
  const hcLauncher: HcLauncherLike = {
    launch: () => Promise.reject(new Error('the Claude launch must not be used for another tool')),
    launchTool: (request: HcToolLaunchRequest): Promise<HcToolLaunchResult> => {
      world.launches.push(request);
      if (world.launchError !== undefined) {
        return Promise.reject(world.launchError);
      }
      return Promise.resolve({ address: `t${world.nextTerminal++}`, name: request.name, cwd: request.cwd, startedAt: world.now });
    },
  };
  const host = new SessionHost({
    configDir,
    hcLauncher,
    clock: () => world.now,
    // A claude version read would mean that claude was run for a launch of another tool.
    readVersion: () => Promise.reject(new Error('claude --version must not run for another tool')),
    findToolSessions: (tool, query) => {
      world.finds.push({ tool, query });
      if (world.storeError !== undefined) {
        return Promise.reject(world.storeError);
      }
      return Promise.resolve(world.stored.filter((entry) => entry.tool === tool && entry.cwd === query.cwd && entry.startedAt >= query.since));
    },
    // The timer is never started in tests: pollTools() is called by hand.
    toolPollIntervalMs: 3_600_000,
  });
  hosts.push(host);
  await host.init();
  const events: HostEvent[] = [];
  host.events.subscribe((event) => events.push(event));
  return { host, world, cwd, other, configDir, events };
}

async function rejection(work: Promise<unknown>): Promise<LaunchError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof LaunchError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected a LaunchError, the call succeeded');
}

describe('launch of another tool (hc)', () => {
  it('records the terminal with the tool, the launch time and the folder, and NO tool session id; claude is not run', async () => {
    const { host, world, cwd, configDir } = await setup();
    const view = await host.launch({ hostKind: 'hc', tool: 'opencode', cwd, model: 'anthropic/claude-sonnet-5-5', name: 'am-oc' });
    expect(view).toMatchObject({ hostKind: 'hc', tool: 'opencode', cwd, name: 'am-oc', hcAddress: 't1', startedAt: world.now, status: 'live', state: 'unobserved', toolLink: 'waiting', claudeVersion: '' });
    expect(view.toolSessionId).toBeUndefined();
    expect(view.note).toMatch(/first message/);
    expect(world.launches).toEqual([{ cwd, name: 'am-oc', tool: 'opencode', options: { model: 'anthropic/claude-sonnet-5-5' } }]);
    const records = await readOwnedState(ownedStatePath(configDir));
    expect(records[0]).toMatchObject({ tool: 'opencode', hcAddress: 't1' });
    expect(records[0]?.toolSessionId).toBeUndefined();
  });

  it('passes only the allow-listed options: the permission mode of Codex goes as a sandbox mode, a bypass is refused before hc is asked', async () => {
    const { host, world, cwd } = await setup();
    await host.launch({ hostKind: 'hc', tool: 'codex', cwd, permissionMode: 'read-only' });
    expect(world.launches[0]?.options).toEqual({ permissionMode: 'read-only' });
    const refused = await rejection(host.launch({ hostKind: 'hc', tool: 'codex', cwd, permissionMode: 'danger-full-access' }));
    expect(refused.code).toBe('invalid-permission-mode');
    expect(world.launches).toHaveLength(1);
  });

  it('refuses another host for another tool and a launcher that cannot start it, with a message', async () => {
    const { host, cwd } = await setup();
    expect((await rejection(host.launch({ hostKind: 'stream-json', tool: 'codex', cwd }))).code).toBe('tool-host-unsupported');
    const bare = new SessionHost({ configDir: join(cwd, '..', 'bare-config'), hcLauncher: { launch: () => Promise.reject(new Error('no')) } });
    hosts.push(bare);
    await bare.init();
    expect((await rejection(bare.launch({ hostKind: 'hc', tool: 'codex', cwd }))).code).toBe('tool-launcher-missing');
  });

  it('shows a missing program as the launcher said it and records nothing', async () => {
    const { host, world, cwd, configDir } = await setup();
    world.launchError = new LaunchError('tool-not-found', 'Codex could not be started: not found on PATH', 'put it on the PATH of herdr-core');
    const failed = await rejection(host.launch({ hostKind: 'hc', tool: 'codex', cwd }));
    expect(failed.code).toBe('tool-not-found');
    expect(host.list()).toEqual([]);
    expect(await readOwnedState(ownedStatePath(configDir))).toEqual([]);
  });
});

describe('lazy link (D59)', () => {
  it('stays waiting, calmly, while the store has no session of the folder (nothing is an error)', async () => {
    const { host, world, cwd } = await setup();
    const { id } = await host.launch({ hostKind: 'hc', tool: 'codex', cwd });
    world.now += 600_000;
    await host.pollTools();
    const view = host.get(id);
    expect(view.toolLink).toBe('waiting');
    expect(view.toolLinkError).toBeUndefined();
    expect(world.finds[0]).toMatchObject({ tool: 'codex', query: { cwd, since: 1_000_000 } });
  });

  it('links the one new session of the folder, persists it and emits an event', async () => {
    const { host, world, cwd, other, configDir, events } = await setup();
    const { id } = await host.launch({ hostKind: 'hc', tool: 'codex', cwd });
    world.stored.push(fact('codex', 'old', cwd, world.now - 5), fact('codex', 'elsewhere', other, world.now + 1), fact('opencode', 'other-tool', cwd, world.now + 2), fact('codex', 'mine', cwd, world.now + 10));
    await host.pollTools();
    expect(host.get(id)).toMatchObject({ toolLink: 'linked', toolSessionId: 'mine' });
    expect((await readOwnedState(ownedStatePath(configDir)))[0]?.toolSessionId).toBe('mine');
    expect(events.map((event) => event.type)).toContain('session.tool_linked');
    // Linked: the store is not read again for this record.
    const reads = world.finds.length;
    await host.pollTools();
    expect(world.finds).toHaveLength(reads);
  });

  it('two candidates are an explicit error that names both, the terminal keeps running, and it is not asked again (never a guess)', async () => {
    const { host, world, cwd, events } = await setup();
    const { id } = await host.launch({ hostKind: 'hc', tool: 'opencode', cwd });
    world.stored.push(fact('opencode', 'ses_a', cwd, world.now + 1), fact('opencode', 'ses_b', cwd, world.now + 2));
    await host.pollTools();
    const view = host.get(id);
    expect(view).toMatchObject({ toolLink: 'error', toolLinkError: { code: 'ambiguous-tool-session' } });
    expect(view.toolSessionId).toBeUndefined();
    expect(view.toolLinkError?.reason).toContain('ses_a');
    expect(view.toolLinkError?.reason).toContain('ses_b');
    expect(events.map((event) => event.type)).toContain('session.tool_link_failed');
    const reads = world.finds.length;
    await host.pollTools();
    expect(world.finds).toHaveLength(reads);
  });

  it('two unlinked terminals of one tool in one folder: one new session cannot be told apart, both say so', async () => {
    const { host, world, cwd } = await setup();
    const a = await host.launch({ hostKind: 'hc', tool: 'codex', cwd });
    world.now += 1000;
    const b = await host.launch({ hostKind: 'hc', tool: 'codex', cwd });
    world.stored.push(fact('codex', 'only', cwd, world.now + 5));
    await host.pollTools();
    for (const id of [a.id, b.id]) {
      expect(host.get(id)).toMatchObject({ toolLink: 'error', toolLinkError: { code: 'ambiguous-tool-session' } });
      expect(host.get(id).toolSessionId).toBeUndefined();
    }
    expect(host.get(a.id).toolLinkError?.fix).toMatch(/one session at a time|close/);
  });

  it('a session already linked to another terminal is not a candidate for a later launch in the same folder', async () => {
    const { host, world, cwd } = await setup();
    const a = await host.launch({ hostKind: 'hc', tool: 'codex', cwd });
    world.stored.push(fact('codex', 'first', cwd, world.now + 1));
    await host.pollTools();
    expect(host.get(a.id).toolSessionId).toBe('first');
    world.now += 5000;
    const b = await host.launch({ hostKind: 'hc', tool: 'codex', cwd });
    // The first terminal keeps its session; the second one wrote its own after its launch.
    world.stored.push(fact('codex', 'first', cwd, world.now + 1), fact('codex', 'second', cwd, world.now + 2));
    await host.pollTools();
    expect(host.get(b.id)).toMatchObject({ toolLink: 'linked', toolSessionId: 'second' });
  });

  it('an unreadable store is a visible error with its text, retried, and cleared by the next good read', async () => {
    const { host, world, cwd } = await setup();
    const { id } = await host.launch({ hostKind: 'hc', tool: 'opencode', cwd });
    world.storeError = new LaunchError('tool-store-unreadable', 'the OpenCode database C:/x/opencode.db is locked', 'close OpenCode');
    await host.pollTools();
    expect(host.get(id)).toMatchObject({ toolLink: 'error', toolLinkError: { code: 'tool-store-unreadable', fix: 'close OpenCode' } });
    world.storeError = undefined;
    world.stored.push(fact('opencode', 'ses_1', cwd, world.now + 1));
    await host.pollTools();
    expect(host.get(id)).toMatchObject({ toolLink: 'linked', toolSessionId: 'ses_1' });
    expect(host.get(id).toolLinkError).toBeUndefined();
  });

  it('a store error that is not a LaunchError is still shown, with an actionable fix', async () => {
    const { host, world, cwd } = await setup();
    const { id } = await host.launch({ hostKind: 'hc', tool: 'codex', cwd });
    world.storeError = new Error('EPERM: operation not permitted');
    await host.pollTools();
    expect(host.get(id).toolLinkError).toMatchObject({ code: 'tool-store-failed' });
    expect(host.get(id).toolLinkError?.reason).toContain('EPERM');
  });

  it('survives a restart: the record stays live and unlinked, and the poll resumes', async () => {
    const first = await setup();
    const { id } = await first.host.launch({ hostKind: 'hc', tool: 'codex', cwd: first.cwd });
    await first.host.flush();
    const second = await setup({ configDir: first.configDir });
    second.world.now = first.world.now;
    second.world.stored.push(fact('codex', 'late', first.cwd, first.world.now + 1));
    // The host already looked once while it started (a poll that began before the session existed); the explicit one is the next.
    await second.host.pollTools();
    await second.host.pollTools();
    expect(second.host.get(id)).toMatchObject({ status: 'live', toolSessionId: 'late' });
  });
});

describe('what does not exist for another tool', () => {
  it.each([
    ['send', (host: SessionHost, id: string) => host.send(id, { text: 'hi', images: [] })],
    ['interrupt', (host: SessionHost, id: string) => host.interrupt(id)],
    ['permission mode', (host: SessionHost, id: string) => host.setPermissionMode(id, 'default')],
    ['permission decision', (host: SessionHost, id: string) => host.decide(id, 'r', { decision: 'allow' } as never)],
    ['stop', (host: SessionHost, id: string) => host.stop(id)],
    ['resume', (host: SessionHost, id: string) => host.resume(id)],
    ['switch', (host: SessionHost, id: string) => host.switchHost(id, 'stream-json')],
    ['adopt', (host: SessionHost, id: string) => host.adopt(id)],
  ])('refuses %s with a message naming the tool and what to do instead', async (_name, action) => {
    const { host, cwd } = await setup();
    const { id } = await host.launch({ hostKind: 'hc', tool: 'codex', cwd });
    const failed = await rejection(action(host, id));
    expect(failed.reason).toMatch(/Codex/);
    expect(failed.fix).toMatch(/terminal/);
  });

  it('refuses to fork a session of another tool (by its local id and by the id the tool gave)', async () => {
    const { host, world, cwd } = await setup();
    const { id } = await host.launch({ hostKind: 'hc', tool: 'codex', cwd });
    world.stored.push(fact('codex', '99999999-9999-4999-8999-999999999999', cwd, world.now + 1));
    await host.pollTools();
    for (const forkOf of [id, '99999999-9999-4999-8999-999999999999']) {
      const failed = await rejection(host.launch({ hostKind: 'stream-json', cwd, forkOf }));
      expect(failed.code).toBe('tool-not-claude');
      expect(failed.reason).toMatch(/Codex/);
    }
  });

  it('can be forgotten like any hc entry', async () => {
    const { host, cwd } = await setup();
    const { id } = await host.launch({ hostKind: 'hc', tool: 'codex', cwd });
    await host.forget(id);
    expect(host.list()).toEqual([]);
  });
});
