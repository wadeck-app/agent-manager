import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { isPidAlive } from '../../process/pidAlive.js';
import type { ProcessFacts } from '../../process/processIdentity.js';
import type { Session } from '../../registry/session.js';
import { removeDir } from '../../testing/testFixtures.js';
import { assistantLine, humanPrompt, jsonl, textBlock, toolUseBlock } from '../../transcript/testFixtures.js';
import type { Obj } from '../../transcript/testFixtures.js';
import { LaunchError } from '../errors.js';
import type { HcControlLike, HcTerminalInfo } from '../external/HcControl.js';
import type { StreamJsonSession, StreamJsonSessionOptions } from '../streamjson/StreamJsonSession.js';
import { hostAuditFile } from './hostAudit.js';
import { SessionHost } from './SessionHost.js';
import type { SessionHostOptions } from './SessionHost.js';
import { ownedStatePath, readOwnedState } from './stateFile.js';
import type { HostEvent } from './types.js';

/*
 * Mock tests of the adoption of an EXTERNAL session (#71 slice A, research/adopt-external.md): the fake claude (a real child process) and a fake herdr-core
 * (an in-memory world: terminals, the Claude Code registry, the calls made). Nothing talks to the real hc, the real claude or the real registry.
 */

const FAKE_CLAUDE = fileURLToPath(new URL('../testSupport/fakeClaude.mjs', import.meta.url));
const EXT = '0c9d2a5e-1111-4222-8333-444455556666';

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
  registry: Session[];
  terminals: Map<string, HcTerminalInfo>;
  /** Every call on the fake hc, in order. */
  hcCalls: string[];
  bgAgents: { id: string; sessionId: string; state: string; pid?: number; status?: string }[];
  /** Every `claude stop <job>` the host ran. */
  bgStops: string[];
  /** The stop throws this. */
  bgStopError?: string;
  /** The supervisor cannot be asked (list throws this). */
  bgListError?: string;
  /** The stop is accepted but the registry entry stays (the session keeps running). */
  bgStopIgnored?: boolean;
  transcript: Obj[];
  located: boolean;
  transcriptFile: string;
  onKeys: 'exit' | 'ignore';
  /** The terminal runs a shell and claude is its foreground program (the usual external case): the keys end claude, the terminal stays alive with the shell in front. */
  shellTerminal?: boolean;
  /** hc cannot be asked (found: false with this reason). */
  hcDown?: string;
  /** Holds the start of the Web child until released. */
  startGate?: Promise<void>;
  startError?: Error;
  startOptions: StreamJsonSessionOptions[];
  /** The OS facts per pid (slice B). A pid not in the map does not exist. */
  procs: Map<number, ProcessFacts>;
  /** Pids the fake OS says are running (isPidAlive). */
  alivePids: Set<number>;
  /** Every pid the host asked to end (the fake never ends anything real). */
  terminated: number[];
  /** The end request throws this (the process stays). */
  terminateError?: string;
  /** The end request is accepted but the process keeps running. */
  survives?: boolean;
  /** Every inspect call: the pids and whether it was fresh. */
  inspected: { pids: number[]; fresh: boolean }[];
}

const regSession = (pid: number, sessionId: string, over: Partial<Session> = {}): Session => ({ file: `${pid}.json`, pid, sessionId, cwd: '/work', folder: 'work', status: 'idle', statusGroup: 'idle', statusAgeMs: 60_000, alive: true, livenessCheck: 'pid-only', ...over });

const RULE_LINE = String.fromCharCode(0x2500).repeat(40);
const PROMPT_MARK = String.fromCharCode(0x276f);
const EMPTY_SCREEN = `${PROMPT_MARK} an old message
  an answer

${RULE_LINE}
${PROMPT_MARK} 
${RULE_LINE}
  status line`;

const assistantWith = (model: string): Obj => {
  const line = assistantLine(2, 'm1', 0, textBlock('hi'));
  return { ...line, message: { ...(line['message'] as Obj), model } };
};

interface Fixture {
  host: SessionHost;
  world: World;
  cwd: string;
  configDir: string;
  claudeLog: string;
  events: () => HostEvent[];
  audit: () => { action: string; outcome: string; details: Record<string, unknown> }[];
  /** The external session: a registry entry, and an hc terminal that runs its pid. */
  external: (over?: { terminal?: boolean }) => { pid: number; address: string };
}

async function setup(options: Partial<SessionHostOptions> = {}, maxLive?: number): Promise<Fixture> {
  const root = mkdtempSync(join(tmpdir(), 'agent-manager-adopt-'));
  dirs.push(root);
  const configDir = join(root, 'config');
  const cwd = join(root, 'project');
  mkdirSync(cwd, { recursive: true });
  const claudeLog = join(root, 'claude.ndjson');
  const world: World = {
    now: 1_000_000,
    registry: [],
    terminals: new Map(),
    hcCalls: [],
    bgAgents: [],
    bgStops: [],
    transcript: [humanPrompt(1, 'hello', { cwd, permissionMode: 'plan' }), assistantWith('claude-haiku-4-5')],
    located: true,
    transcriptFile: join(root, 'transcript.jsonl'),
    onKeys: 'exit',
    startOptions: [],
    procs: new Map(),
    alivePids: new Set(),
    terminated: [],
    inspected: [],
  };
  const writeTranscript = (): void => writeFileSync(world.transcriptFile, jsonl(world.transcript));
  writeTranscript();
  // The transcript is rewritten by a test through this hook.
  (world as World & { rewrite?: () => void }).rewrite = writeTranscript;

  const control: HcControlLike = {
    probe: () => Promise.resolve(),
    get: (address) => {
      world.hcCalls.push(`get ${address}`);
      const info = world.terminals.get(address);
      return Promise.resolve(info === undefined ? undefined : { ...info });
    },
    findByPid: (pid) => {
      world.hcCalls.push(`find ${pid}`);
      if (world.hcDown !== undefined) {
        return Promise.resolve({ found: false as const, reason: world.hcDown });
      }
      const info = [...world.terminals.values()].find((terminal) => !terminal.finished && terminal.foregroundPid === pid);
      return Promise.resolve(info === undefined ? { found: false as const, reason: `no herdr-core terminal runs the session process (pid ${pid}; 1 Claude Code terminal(s) examined)` } : { found: true as const, info: { ...info } });
    },
    screen: (address) => {
      world.hcCalls.push(`read ${address}`);
      return Promise.resolve(EMPTY_SCREEN);
    },
    keys: (address, keys) => {
      world.hcCalls.push(`keys ${address} ${keys.join(' ')}`);
      const info = world.terminals.get(address);
      if (info !== undefined && world.onKeys === 'exit') {
        world.terminals.set(address, world.shellTerminal === true ? { ...info, foregroundPid: 6000 } : { ...info, finished: true, exitCode: 0, reason: 'exited' });
        world.registry = world.registry.filter((session) => session.pid !== info.foregroundPid);
      }
      return Promise.resolve();
    },
    kill: (address) => {
      world.hcCalls.push(`kill ${address}`);
      const info = world.terminals.get(address);
      if (info !== undefined) {
        world.terminals.set(address, { ...info, finished: true, exitCode: 1, reason: 'killed' });
        world.registry = world.registry.map((session) => (session.pid === info.foregroundPid ? { ...session, alive: false, status: 'busy', statusGroup: 'busy' as const } : session));
      }
      return Promise.resolve();
    },
    remove: (address) => {
      world.hcCalls.push(`rm ${address}`);
      world.terminals.delete(address);
      return Promise.resolve();
    },
  };

  const host = new SessionHost({
    configDir,
    claude: { command: process.execPath, commandArgs: [FAKE_CLAUDE], env: { ...process.env, FAKE_CLAUDE_LOG: claudeLog } },
    closeTimeoutMs: 3000,
    hcLauncher: { launch: () => Promise.reject(new Error('the adoption never launches an hc terminal')) },
    hcControl: control,
    bgLauncher: { launch: () => Promise.reject(new Error('no bg launch in these tests')), list: () => (world.bgListError === undefined ? Promise.resolve(world.bgAgents.map((agent) => ({ ...agent, cwd, kind: 'background' }))) : Promise.reject(new Error(world.bgListError))), stop: (jobId) => {
        world.bgStops.push(jobId);
        if (world.bgStopError !== undefined) {
          return Promise.reject(new Error(world.bgStopError));
        }
        if (world.bgStopIgnored !== true) {
          // Measured (research/adopt-bg.md b5, b6): the registry file goes, the job stays listed, finished, without pid.
          const job = world.bgAgents.find((agent) => agent.id === jobId);
          world.registry = world.registry.filter((session) => session.jobId !== jobId && session.pid !== job?.pid);
          world.bgAgents = world.bgAgents.map((agent) => (agent.id === jobId ? { id: agent.id, sessionId: agent.sessionId, state: 'done' } : agent));
        }
        return Promise.resolve();
      }, respawn: () => Promise.resolve(), remove: () => Promise.resolve() },
    processInspector: {
      inspect: (pids, inspectOptions) => {
        world.inspected.push({ pids: [...pids], fresh: inspectOptions?.fresh === true });
        return Promise.resolve(new Map(pids.map((pid) => [pid, world.procs.get(pid) ?? ({ state: 'absent', pid } as ProcessFacts)])));
      },
    },
    isPidAlive: (pid) => world.alivePids.has(pid),
    terminateProcess: (pid) => {
      world.terminated.push(pid);
      if (world.terminateError !== undefined) {
        return Promise.reject(new Error(world.terminateError));
      }
      if (world.survives !== true) {
        world.alivePids.delete(pid);
        world.procs.delete(pid);
        world.registry = world.registry.map((session) => (session.pid === pid ? { ...session, alive: false } : session));
      }
      return Promise.resolve('fake end request');
    },
    readRegistry: () => Promise.resolve({ ok: true as const, dir: '(test)', sessions: [...world.registry], unreadable: [] }),
    locateTranscript: () => Promise.resolve(world.located ? { ok: true as const, path: world.transcriptFile, projectDir: join(root, 'projects'), via: 'search' as const } : { ok: false as const, error: { code: 'not-found' as const, message: 'no transcript', fix: 'send a message first', tried: [] } }),
    trustCheck: () => Promise.resolve({ trusted: true as const }),
    clock: () => world.now,
    sleep: (ms) => {
      world.now += ms;
      return Promise.resolve();
    },
    switchStopTimeoutMs: 1000,
    startSession: async (sessionOptions) => {
      world.startOptions.push(sessionOptions);
      await world.startGate;
      if (world.startError !== undefined) {
        throw world.startError;
      }
      const { StreamJsonSession: Real } = await import('../streamjson/StreamJsonSession.js');
      return Real.start(sessionOptions) as Promise<StreamJsonSession>;
    },
    ...(maxLive === undefined ? {} : { maxLiveSessions: maxLive }),
    ...options,
  });
  hosts.push(host);
  await host.init();
  return {
    host,
    world,
    cwd,
    configDir,
    claudeLog,
    events: () => host.events.replay(undefined).events,
    audit: () =>
      readFileSync(hostAuditFile(configDir, world.now), 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as { action: string; outcome: string; details: Record<string, unknown> }),
    external: (over = {}) => {
      const pid = 5001;
      world.registry.push(regSession(pid, EXT, { cwd }));
      const address = 't7';
      if (over.terminal !== false) {
        world.terminals.set(address, { address, finished: false, foregroundPid: pid, state: 'done' });
      }
      return { pid, address };
    },
  };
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

async function claudeArgvs(log: string): Promise<string[][]> {
  // The log file exists before the process that appends to it has written its line: wait for one argv, not only for the file.
  for (let attempt = 0; attempt < 100 && (!existsSync(log) || !readFileSync(log, 'utf8').includes('"argv"')); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  return existsSync(log)
    ? readFileSync(log, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as { argv?: string[] })
        .filter((entry) => entry.argv !== undefined && !entry.argv.includes('--version'))
        .map((entry) => entry.argv as string[])
    : [];
}

const rewrite = (f: Fixture, transcript: Obj[]): void => {
  f.world.transcript = transcript;
  writeFileSync(f.world.transcriptFile, jsonl(transcript));
};

describe('adopt: the external process runs in an hc terminal', () => {
  it('ends it with ctrl+c ctrl+c, proves it dead, and resumes the SAME id as a Web session with the model and mode of the transcript', async () => {
    const f = await setup();
    const { address } = f.external();
    const result = await f.host.adopt(EXT);

    expect(result).toMatchObject({ from: 'hc', forced: false, readiness: { state: 'free', reasons: [] } });
    expect(result.session).toMatchObject({ id: EXT, hostKind: 'stream-json', status: 'live', model: 'haiku', permissionMode: 'plan', cwd: f.cwd });
    // Only the proven foreground pid is touched: find, then the quiet-prompt keys, never a kill, never a removal of the user's terminal.
    expect(f.world.hcCalls.filter((call) => call.startsWith('keys') || call.startsWith('kill') || call.startsWith('rm'))).toEqual([`keys ${address} ctrl+c ctrl+c`]);
    expect(f.world.hcCalls[0]).toBe('find 5001');
    expect(result.notes.join(' ')).toContain(`hc rm ${address}`);
    // The child was started with --resume <same id> and the explicit model and mode.
    const [argv] = await claudeArgvs(f.claudeLog);
    expect(argv).toEqual(expect.arrayContaining(['--resume', EXT, '--model', 'haiku', '--permission-mode', 'plan']));
    expect(isPidAlive(result.session.pid ?? 0)).toBe(true);
    // One record, in the file and in the list.
    expect((await readOwnedState(ownedStatePath(f.configDir))).map((record) => record.id)).toEqual([EXT]);
    expect(f.host.list()).toHaveLength(1);
    expect(f.events().map((event) => event.type)).toContain('session.adopted');
  });

  it('a terminal that runs a shell stays alive after claude exits: the foreground changing from claude is the end, and nothing else of the terminal is touched', async () => {
    const f = await setup();
    const { address } = f.external();
    f.world.shellTerminal = true;
    const result = await f.host.adopt(EXT);
    expect(result.session).toMatchObject({ id: EXT, hostKind: 'stream-json', status: 'live' });
    expect(f.world.hcCalls.filter((call) => call.startsWith('keys') || call.startsWith('kill') || call.startsWith('rm'))).toEqual([`keys ${address} ctrl+c ctrl+c`]);
  });

  it('audits the stop (via adopt), the resume and the adoption, metadata only', async () => {
    const f = await setup();
    f.external();
    await f.host.adopt(EXT);
    const lines = f.audit();
    expect(lines.map((line) => line.action)).toEqual(['stop', 'resume', 'adopt']);
    expect(lines[0]?.details).toMatchObject({ hostKind: 'hc', via: 'adopt', hcAddress: 't7', how: 'keys', pid: 5001 });
    expect(lines[1]?.details).toMatchObject({ hostKind: 'stream-json', via: 'adopt' });
    expect(lines[2]).toMatchObject({ outcome: 'ok', details: { state: 'hc', forced: false, from: 'hc', readiness: 'free' } });
    expect(JSON.stringify(lines)).not.toContain('hello');
  });

  it('refuses a running tool without force: nothing typed, nothing started, no record; the reason names the tool', async () => {
    const f = await setup();
    f.external();
    rewrite(f, [humanPrompt(1, 'go', { cwd: f.cwd }), assistantLine(2, 'm1', 0, toolUseBlock('t1', 'Bash', { command: 'node wait.mjs' }))]);
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('switch-not-ready');
    expect(error.reason).toContain('node wait.mjs');
    expect(error.fix).toMatch(/force/);
    expect(f.world.hcCalls.some((call) => call.startsWith('keys') || call.startsWith('kill'))).toBe(false);
    expect(f.host.list()).toEqual([]);
    expect(f.world.startOptions).toEqual([]);
    expect(f.audit().find((line) => line.action === 'adopt')?.outcome).toMatch(/^failed: /);
  });

  it('with force a busy terminal is killed (hc kill, the only way), the orphan risk is in the notes, and the adoption goes on', async () => {
    const f = await setup();
    f.external();
    rewrite(f, [humanPrompt(1, 'go', { cwd: f.cwd }), assistantLine(2, 'm1', 0, toolUseBlock('t1', 'Bash', { command: 'node wait.mjs' }))]);
    const result = await f.host.adopt(EXT, { force: true });
    expect(result).toMatchObject({ forced: true, readiness: { state: 'busy' } });
    expect(f.world.hcCalls).toContain('kill t7');
    expect(f.world.hcCalls.some((call) => call.startsWith('keys'))).toBe(false);
    expect(result.notes.join(' ')).toMatch(/may keep running unseen/);
    expect(result.notes.join(' ')).toMatch(/stale registry file/);
    expect(f.audit().find((line) => line.action === 'adopt')?.details).toMatchObject({ forced: true, readiness: 'busy' });
  });

  it('a terminal that ignores the keys fails with switch-stop-timeout (nothing is killed without force), the Web session is not started, no record', async () => {
    const f = await setup();
    f.external();
    f.world.onKeys = 'ignore';
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('switch-stop-timeout');
    expect(f.world.hcCalls.some((call) => call.startsWith('kill'))).toBe(false);
    expect(f.world.startOptions).toEqual([]);
    expect(f.host.list()).toEqual([]);
  });

  it('a start that fails AFTER the stop lists the session as exited (Resume is one click away) and the error carries the manual command', async () => {
    const f = await setup();
    f.external();
    f.world.startError = new Error('claude exploded');
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-target-failed');
    expect(error.reason).toContain('was stopped in its terminal');
    expect(error.fix).toContain(`claude --resume ${EXT} --model haiku --permission-mode plan`);
    expect(f.host.get(EXT)).toMatchObject({ hostKind: 'stream-json', status: 'exited', model: 'haiku', permissionMode: 'plan' });
    expect(f.host.get(EXT).resumable).toBe(true);
  });
});

describe('adopt: the external process runs in another terminal', () => {
  it('is NEVER stopped: adopt-process-alive with the pid and the way to exit it; hc is only asked, nothing typed, killed or started', async () => {
    const f = await setup();
    f.external({ terminal: false });
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-process-alive');
    expect(error.reason).toContain('pid 5001');
    expect(error.fix).toMatch(/Ctrl\+C twice/);
    expect(f.world.hcCalls.every((call) => call.startsWith('find'))).toBe(true);
    expect(f.world.startOptions).toEqual([]);
    expect(f.host.list()).toEqual([]);
  });

  it('an hc that cannot be asked is the same refusal, with the reason (no kill, no guess)', async () => {
    const f = await setup();
    f.external();
    f.world.hcDown = 'herdr-core could not be asked (hc is not installed)';
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-process-alive');
    expect(error.reason).toContain('hc is not installed');
    expect(f.world.hcCalls.some((call) => call.startsWith('keys') || call.startsWith('kill'))).toBe(false);
  });

  it('two live processes hold the id: session-held, nothing touched', async () => {
    const f = await setup();
    f.external();
    f.world.registry.push(regSession(5002, EXT, { cwd: f.cwd }));
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('session-held');
    expect(f.world.hcCalls.some((call) => call.startsWith('keys') || call.startsWith('kill'))).toBe(false);
  });
});

describe('adopt: the process has ended', () => {
  it('resumes it as it is: no hc call, nothing stopped, the folder from the transcript when the registry file is gone', async () => {
    const f = await setup();
    const result = await f.host.adopt(EXT);
    expect(result).toMatchObject({ from: 'ended', readiness: { state: 'free' } });
    expect(result.session).toMatchObject({ id: EXT, cwd: f.cwd, hostKind: 'stream-json' });
    expect(f.world.hcCalls).toEqual([]);
    expect(f.audit().map((line) => line.action)).toEqual(['resume', 'adopt']);
  });

  it('a stale registry file of the dead pid does not hold it (said in the notes, never deleted)', async () => {
    const f = await setup();
    f.world.registry.push(regSession(5001, EXT, { cwd: f.cwd, alive: false, status: 'busy', statusGroup: 'busy' }));
    const result = await f.host.adopt(EXT);
    expect(result.notes.join(' ')).toMatch(/stale registry file 5001\.json/);
    expect(f.world.registry).toHaveLength(1);
  });

  it('a live background session of the id refuses (session-held)', async () => {
    const f = await setup();
    f.world.bgAgents.push({ id: 'job1', sessionId: EXT, state: 'working' });
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('session-held');
    expect(f.world.startOptions).toEqual([]);
  });
});

describe('adopt: a session with no transcript (never received a prompt)', () => {
  it('is started fresh as a Web session with --session-id of the same id: no resume, no model or mode from a transcript, said in the notes and the audit', async () => {
    const f = await setup();
    f.external();
    f.world.located = false;
    const result = await f.host.adopt(EXT);
    expect(result.session).toMatchObject({ id: EXT, hostKind: 'stream-json', status: 'live' });
    expect(f.world.startOptions).toHaveLength(1);
    expect(f.world.startOptions[0]).toMatchObject({ sessionId: EXT });
    expect(f.world.startOptions[0]?.resume).toBeUndefined();
    expect(f.world.startOptions[0]?.model).toBeUndefined();
    expect(f.world.startOptions[0]?.permissionMode).toBeUndefined();
    expect(result.notes.join(' ')).toContain('the session had no conversation yet: it was started fresh with the same id');
    expect(f.audit().find((line) => line.action === 'adopt')?.details).toMatchObject({ fresh: true });
  });

  it('a session WITH a transcript is unchanged: --resume and no fresh flag', async () => {
    const f = await setup();
    const result = await f.host.adopt(EXT);
    expect(f.world.startOptions[0]).toMatchObject({ resume: EXT });
    expect(result.notes.join(' ')).not.toContain('fresh');
    expect(f.audit().find((line) => line.action === 'adopt')?.details).not.toHaveProperty('fresh');
  });
});

describe('adopt: what is passed to the resume', () => {
  it('never re-enables bypassPermissions and says so', async () => {
    const f = await setup();
    rewrite(f, [humanPrompt(1, 'a', { cwd: f.cwd, permissionMode: 'bypassPermissions' }), assistantWith('claude-haiku-4-5')]);
    const result = await f.host.adopt(EXT);
    expect(result.session.permissionMode).toBeUndefined();
    expect(f.world.startOptions[0]?.permissionMode).toBeUndefined();
    expect(result.notes.join(' ')).toMatch(/NOT re-enabled/);
  });

  it('no model in the transcript: none is passed and the notes say Claude Code picks its default', async () => {
    const f = await setup();
    rewrite(f, [humanPrompt(1, 'a', { cwd: f.cwd })]);
    const result = await f.host.adopt(EXT);
    expect(f.world.startOptions[0]?.model).toBeUndefined();
    expect(result.notes.join(' ')).toMatch(/names no model/);
  });

  it('the bare Bedrock id of the transcript is passed as the alias (the id is refused by claude --model), and the note says it', async () => {
    const f = await setup();
    rewrite(f, [humanPrompt(1, 'a', { cwd: f.cwd }), assistantWith('anthropic.claude-haiku-4-5-20251001-v1:0')]);
    const result = await f.host.adopt(EXT);
    expect(f.world.startOptions[0]?.model).toBe('haiku');
    expect(result.notes.join(' ')).toContain('anthropic.claude-haiku-4-5-20251001-v1:0');
    expect(result.notes.join(' ')).toContain('alias haiku');
  });

  it('a model family without alias is not passed, and the note says Claude Code uses its default model', async () => {
    const f = await setup();
    rewrite(f, [humanPrompt(1, 'a', { cwd: f.cwd }), assistantWith('claude-fable-5-1')]);
    const result = await f.host.adopt(EXT);
    expect(f.world.startOptions[0]?.model).toBeUndefined();
    expect(result.notes.join(' ')).toMatch(/\(claude-fable-5-1\) was not passed to the resume: .*Claude Code uses its default model/);
  });

  it('an unusable model name is not passed (never a flag), with a note', async () => {
    const f = await setup();
    rewrite(f, [humanPrompt(1, 'a', { cwd: f.cwd }), assistantWith('--dangerously-skip-permissions')]);
    const result = await f.host.adopt(EXT);
    expect(f.world.startOptions[0]?.model).toBeUndefined();
    expect(result.notes.join(' ')).toMatch(/was not passed/);
  });
});

describe('adopt: refusals before anything is touched', () => {
  it('no transcript and no folder in the registry: adopt-cwd-unknown (nothing to start in), nothing stopped', async () => {
    const f = await setup();
    f.world.located = false;
    f.world.registry.length = 0;
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-cwd-unknown');
    expect(f.world.startOptions).toEqual([]);
  });

  it('a folder that is in neither the registry nor the transcript: adopt-cwd-unknown', async () => {
    const f = await setup();
    f.world.transcript = [{ type: 'permission-mode', permissionMode: 'default' }];
    writeFileSync(f.world.transcriptFile, jsonl(f.world.transcript));
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-cwd-unknown');
  });

  it('a folder that no longer exists: adopt-cwd-missing, nothing stopped', async () => {
    const f = await setup();
    f.external();
    f.world.registry = [regSession(5001, EXT, { cwd: join(f.cwd, 'gone') })];
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-cwd-missing');
    expect(f.world.hcCalls.some((call) => call.startsWith('keys'))).toBe(false);
  });

  it('a session the daemon already lists is refused (adopt-owned): use Resume or the hand-over', async () => {
    const f = await setup();
    const own = await f.host.launch({ hostKind: 'stream-json', cwd: f.cwd });
    const error = await rejection(f.host.adopt(own.id));
    expect(error.code).toBe('adopt-owned');
  });

  it('refuses at the live limit before anything is stopped', async () => {
    const f = await setup({}, 1);
    await f.host.launch({ hostKind: 'stream-json', cwd: f.cwd });
    f.external();
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('too-many-sessions');
    expect(f.world.hcCalls.some((call) => call.startsWith('keys'))).toBe(false);
  });

  it('refuses a malformed id (it becomes an argument of claude)', async () => {
    const f = await setup();
    expect((await rejection(f.host.adopt('--bad'))).code).toBe('invalid-session-id');
  });

  it('a second adoption of the same id while one runs fails with switch-in-progress', async () => {
    const f = await setup();
    let release: () => void = () => undefined;
    f.world.startGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const first = f.host.adopt(EXT);
    // The look is asynchronous: wait until the start was reached.
    for (let attempt = 0; attempt < 200 && f.world.startOptions.length === 0; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('switch-in-progress');
    release();
    await first;
    expect(f.host.list()).toHaveLength(1);
  });
});

describe('adoptCheck (read-only)', () => {
  it('hc: the terminal and the pid; other-terminal: the pid and why; ended; owned', async () => {
    const f = await setup();
    f.external();
    expect(await f.host.adoptCheck(EXT)).toMatchObject({ state: 'hc', pid: 5001, terminal: 't7', cwd: f.cwd, model: 'haiku', permissionMode: 'plan' });
    f.world.hcDown = 'hc is down';
    expect(await f.host.adoptCheck(EXT)).toMatchObject({ state: 'other-terminal', pid: 5001, hcReason: 'hc is down' });
    f.world.registry = [];
    expect(await f.host.adoptCheck(EXT)).toMatchObject({ state: 'ended' });
    const own = await f.host.launch({ hostKind: 'stream-json', cwd: f.cwd });
    expect(await f.host.adoptCheck(own.id)).toMatchObject({ state: 'owned' });
    // Read-only: nothing typed, killed or started by the look.
    expect(f.world.hcCalls.some((call) => call.startsWith('keys') || call.startsWith('kill') || call.startsWith('rm'))).toBe(false);
  });

  it('no transcript is not a blocker any more: the check is not blocked and says the start will be fresh', async () => {
    const f = await setup();
    f.external();
    f.world.located = false;
    const check = await f.host.adoptCheck(EXT);
    expect(check).toMatchObject({ state: 'hc' });
    expect(check.blocked).toBeUndefined();
  });
});

/*
 * Slice B (#71): ending the process of an external session in ANOTHER terminal by pid, behind a typed confirmation and the procStart proof (threat-model T-27).
 * The fake OS (world.procs, world.alivePids) answers every question; the end request is a fake that records the pid: no real process is ever signalled.
 */
const FT = '134392256073260642';
const OTHER_FT = '134392164939424371';
const facts = (pid: number, name = 'claude', startFileTime = FT): ProcessFacts => ({ state: 'found', pid, name, startFileTime });

/** The external session of another terminal, with a procStart in its registry file and a live `claude` process of the same start time. */
function killable(f: Fixture): number {
  const { pid } = f.external({ terminal: false });
  f.world.registry = f.world.registry.map((session) => ({ ...session, procStart: FT }));
  f.world.procs.set(pid, facts(pid));
  f.world.alivePids.add(pid);
  return pid;
}

const SHORT = EXT.slice(0, 8);

describe('adopt: stop this process and adopt (slice B)', () => {
  it('a typed short id: the identity is re-proved without cache, the process is ended once, the session resumes as a Web session', async () => {
    const f = await setup();
    const pid = killable(f);
    const result = await f.host.adopt(EXT, { stopProcess: { confirm: SHORT } });
    expect(result).toMatchObject({ from: 'other-terminal', forced: false, session: { id: EXT, hostKind: 'stream-json', status: 'live' } });
    expect(f.world.terminated).toEqual([pid]);
    // The proof right before the kill is fresh (the check shown to the person may be cached).
    expect(f.world.inspected.some((call) => call.fresh && call.pids.includes(pid))).toBe(true);
    expect(f.world.startOptions[0]).toMatchObject({ resume: EXT });
    expect(f.world.hcCalls.some((call) => call.startsWith('keys') || call.startsWith('kill'))).toBe(false);
    expect(result.notes.join(' ')).toMatch(/ended by pid with its children/);
    const lines = f.audit();
    expect(lines.find((line) => line.action === 'stop')).toMatchObject({ outcome: 'ok', details: { hostKind: 'external', via: 'adopt', how: 'by-pid', pid, processName: 'claude' } });
    expect(lines.find((line) => line.action === 'adopt')).toMatchObject({ outcome: 'ok', details: { killed: true, from: 'other-terminal' } });
    expect(lines.filter((line) => line.action === 'resume')).toHaveLength(1);
  });

  it('the pid, or the short id in capitals with spaces, confirms as well', async () => {
    const f = await setup();
    killable(f);
    await f.host.adopt(EXT, { stopProcess: { confirm: ' 5001 ' } });
    const g = await setup();
    killable(g);
    await g.host.adopt(EXT, { stopProcess: { confirm: SHORT.toUpperCase() } });
    expect(f.world.terminated).toEqual([5001]);
    expect(g.world.terminated).toEqual([5001]);
  });

  it('a wrong or empty confirmation: adopt-confirm-mismatch naming what to type, nothing inspected or ended', async () => {
    const f = await setup();
    killable(f);
    for (const confirm of ['', 'yes', EXT, '5002', SHORT.slice(0, 4)]) {
      const error = await rejection(f.host.adopt(EXT, { stopProcess: { confirm } }));
      expect(error.code).toBe('adopt-confirm-mismatch');
      expect(error.reason).toContain(SHORT);
      expect(error.reason).toContain('5001');
    }
    expect(f.world.terminated).toEqual([]);
    expect(f.world.inspected.filter((call) => call.fresh)).toEqual([]);
    expect(f.world.startOptions).toEqual([]);
  });

  it('the pid was reused by another program: adopt-kill-refused naming it, nothing ended, nothing started, a refusal line in the audit', async () => {
    const f = await setup();
    const pid = killable(f);
    f.world.procs.set(pid, facts(pid, 'Docker Desktop', OTHER_FT));
    const error = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(error.code).toBe('adopt-kill-refused');
    expect(error.reason).toContain('Docker Desktop');
    expect(error.reason).toContain('reused');
    expect(f.world.terminated).toEqual([]);
    expect(f.world.startOptions).toEqual([]);
    expect(f.host.list()).toEqual([]);
    expect(f.audit().find((line) => line.action === 'stop')).toMatchObject({ outcome: expect.stringContaining('refused:') });
  });

  it('the start time matches but the program is not claude: refused', async () => {
    const f = await setup();
    const pid = killable(f);
    f.world.procs.set(pid, facts(pid, 'node'));
    const error = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(error.code).toBe('adopt-kill-refused');
    expect(error.reason).toContain('not a claude program');
    expect(f.world.terminated).toEqual([]);
  });

  it('an identity that cannot be proved is refused, never guessed: no procStart in the file, an OS that cannot answer', async () => {
    const f = await setup();
    const pid = killable(f);
    f.world.registry = f.world.registry.map((session) => {
      const { procStart: _procStart, ...rest } = session;
      return rest;
    });
    const noStart = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(noStart.code).toBe('adopt-kill-refused');
    expect(noStart.reason).toContain('procStart');
    f.world.registry = f.world.registry.map((session) => ({ ...session, procStart: FT }));
    f.world.procs.set(pid, { state: 'unknown', pid, reason: 'powershell.exe is not available' });
    const unknown = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(unknown.code).toBe('adopt-kill-refused');
    expect(unknown.reason).toContain('powershell.exe is not available');
    expect(f.world.terminated).toEqual([]);
  });

  it('busy: switch-not-ready until the person confirms (force), nothing ended before; forced, it ends and resumes', async () => {
    const f = await setup();
    killable(f);
    f.world.registry = f.world.registry.map((session) => ({ ...session, status: 'busy', statusGroup: 'busy' as const, statusAgeMs: 100 }));
    const error = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(error.code).toBe('switch-not-ready');
    expect(f.world.terminated).toEqual([]);
    const result = await f.host.adopt(EXT, { force: true, stopProcess: { confirm: SHORT } });
    expect(result).toMatchObject({ from: 'other-terminal', forced: true, readiness: { state: 'busy' } });
    expect(f.world.terminated).toEqual([5001]);
  });

  it('two live processes hold the id: session-held, nothing ended', async () => {
    const f = await setup();
    killable(f);
    f.world.registry.push(regSession(5002, EXT, { cwd: f.cwd }));
    const error = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(error.code).toBe('session-held');
    expect(f.world.terminated).toEqual([]);
  });

  it('a session that is in an hc terminal or ended needs no kill: adopt-kill-not-needed, nothing touched', async () => {
    const f = await setup();
    f.external();
    const inHc = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(inHc.code).toBe('adopt-kill-not-needed');
    const g = await setup();
    const ended = await rejection(g.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(ended.code).toBe('adopt-kill-not-needed');
    expect(f.world.terminated).toEqual([]);
    expect(f.world.hcCalls.some((call) => call.startsWith('keys') || call.startsWith('kill'))).toBe(false);
  });

  it('the end request is refused and the process still runs: adopt-kill-failed, nothing started, no record', async () => {
    const f = await setup();
    killable(f);
    f.world.terminateError = 'Access is denied.';
    const error = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(error.code).toBe('adopt-kill-failed');
    expect(error.reason).toContain('Access is denied');
    expect(f.world.startOptions).toEqual([]);
    expect(f.host.list()).toEqual([]);
    expect(f.audit().find((line) => line.action === 'stop')).toMatchObject({ outcome: expect.stringContaining('failed:') });
  });

  it('the end request reports an error but the process is gone: the adoption goes on', async () => {
    const gone: { fixture?: Fixture } = {};
    const f = await setup({
      terminateProcess: (target) => {
        const world = gone.fixture!.world;
        world.alivePids.delete(target);
        world.registry = world.registry.map((session) => ({ ...session, alive: false }));
        return Promise.reject(new Error('process not found'));
      },
    });
    gone.fixture = f;
    killable(f);
    const result = await f.host.adopt(EXT, { stopProcess: { confirm: SHORT } });
    expect(result.from).toBe('other-terminal');
  });

  it('the process keeps running after the end request: switch-stop-timeout, the Web session is NOT started and nothing is listed as exited (it still runs)', async () => {
    const f = await setup();
    killable(f);
    f.world.survives = true;
    const error = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(error.code).toBe('switch-stop-timeout');
    expect(error.fix).toContain('Task Manager');
    expect(f.world.startOptions).toEqual([]);
    expect(f.host.list()).toEqual([]);
  });

  it('the pid is taken by another program right after the end request: that counts as gone (never waits on a stranger)', async () => {
    const holder: { fixture?: Fixture } = {};
    const f = await setup({
      terminateProcess: (target) => {
        const world = holder.fixture!.world;
        world.terminated.push(target);
        world.procs.set(target, facts(target, 'Docker Desktop', OTHER_FT));
        world.registry = world.registry.map((session) => ({ ...session, alive: false }));
        return Promise.resolve('fake');
      },
    });
    holder.fixture = f;
    killable(f);
    const result = await f.host.adopt(EXT, { stopProcess: { confirm: SHORT } });
    expect(result.from).toBe('other-terminal');
    expect(f.world.terminated).toEqual([5001]);
  });

  it('the Web child cannot start after the end: adopt-target-failed says the old process is gone, the session is listed as exited', async () => {
    const f = await setup();
    killable(f);
    f.world.startError = new Error('spawn claude ENOENT');
    const error = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: SHORT } }));
    expect(error.code).toBe('adopt-target-failed');
    expect(error.fix).toContain('the old process is gone');
    expect(f.host.list()).toMatchObject([{ id: EXT, status: 'exited' }]);
    expect(f.world.terminated).toEqual([5001]);
  });

  it('without stopProcess nothing changes: the same live process is still adopt-process-alive and is never ended', async () => {
    const f = await setup();
    killable(f);
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-process-alive');
    expect(error.fix).toContain('Stop this process and adopt');
    expect(f.world.terminated).toEqual([]);
  });
});

describe('adoptCheck: the identity proof shown to the person (slice B)', () => {
  it('a proved claude process: kill available with the name, the start and the words that confirm', async () => {
    const f = await setup();
    killable(f);
    const check = await f.host.adoptCheck(EXT);
    expect(check).toMatchObject({ state: 'other-terminal', kill: { available: true, processName: 'claude', startedAt: '2026-11-15T14:13:27.326Z', confirmWith: [SHORT, '5001'] } });
  });

  it('a reused pid or an unproved identity: kill unavailable with the reason', async () => {
    const f = await setup();
    const pid = killable(f);
    f.world.procs.set(pid, facts(pid, 'Docker Desktop', OTHER_FT));
    expect(await f.host.adoptCheck(EXT)).toMatchObject({ kill: { available: false, reason: expect.stringContaining('Docker Desktop') } });
    f.world.procs.set(pid, { state: 'unknown', pid, reason: 'no powershell' });
    expect(await f.host.adoptCheck(EXT)).toMatchObject({ kill: { available: false, reason: expect.stringContaining('no powershell') } });
  });

  it('no kill field when the process is in an hc terminal or has ended', async () => {
    const f = await setup();
    f.external();
    expect((await f.host.adoptCheck(EXT)).kill).toBeUndefined();
    const g = await setup();
    expect((await g.host.adoptCheck(EXT)).kill).toBeUndefined();
  });
});

describe('adopt: a bg session (research/adopt-bg.md)', () => {
  const JOB = '1fda03b0';
  const BG_PID = 7001;
  /** The measured shape: registry entry kind bg, and the supervisor lists the job with its pid. */
  const bgExternal = (f: Fixture): void => {
    f.world.registry.push(regSession(BG_PID, EXT, { cwd: f.cwd, kind: 'bg' }));
    f.world.bgAgents.push({ id: JOB, sessionId: EXT, state: 'done', pid: BG_PID, status: 'idle' });
  };

  it('adoptCheck says bg with the job of the supervisor, and offers no kill', async () => {
    const f = await setup();
    bgExternal(f);
    const check = await f.host.adoptCheck(EXT);
    expect(check.state).toBe('bg');
    expect(check.bg).toEqual({ jobId: JOB });
    expect(check.pid).toBe(BG_PID);
    expect(check.kill).toBeUndefined();
    expect(check.message).toMatch(new RegExp(`claude stop ${JOB}`));
    expect(f.world.inspected).toEqual([]);
    expect(f.world.hcCalls).toEqual([]);
  });

  it('adopt runs claude stop <job> (never a pid kill, never hc), then resumes as a Web session with the same id', async () => {
    const f = await setup();
    bgExternal(f);
    const result = await f.host.adopt(EXT);
    expect(result.from).toBe('bg');
    expect(result.session.id).toBe(EXT);
    expect(f.world.bgStops).toEqual([JOB]);
    expect(f.world.terminated).toEqual([]);
    expect(f.world.hcCalls).toEqual([]);
    expect(f.world.startOptions[0]?.resume).toBe(EXT);
    expect(result.notes.join(' ')).toMatch(new RegExp(`claude rm ${JOB}`));
    const audit = f.audit();
    expect(audit.map((line) => line.action)).toEqual(['stop', 'resume', 'adopt']);
    expect(audit[0]?.details).toMatchObject({ hostKind: 'bg', via: 'adopt', how: 'claude-stop', jobId: JOB, pid: BG_PID });
    expect(audit[2]?.details).toMatchObject({ from: 'bg' });
  });

  it('a stopped job that stays listed as done without a pid does not hold the session', async () => {
    const f = await setup();
    f.world.bgAgents.push({ id: JOB, sessionId: EXT, state: 'done' });
    const result = await f.host.adopt(EXT);
    expect(result.from).toBe('ended');
    expect(f.world.bgStops).toEqual([]);
  });

  it('a busy bg session is refused with switch-not-ready until force, and nothing is stopped', async () => {
    const f = await setup();
    f.world.registry.push(regSession(BG_PID, EXT, { cwd: f.cwd, kind: 'bg', status: 'busy', statusGroup: 'busy', statusAgeMs: 1000 }));
    f.world.bgAgents.push({ id: JOB, sessionId: EXT, state: 'working', pid: BG_PID, status: 'busy' });
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('switch-not-ready');
    expect(f.world.bgStops).toEqual([]);
    const forced = await f.host.adopt(EXT, { force: true });
    expect(forced.forced).toBe(true);
    expect(f.world.bgStops).toEqual([JOB]);
  });

  it('a bg session the supervisor does not list is refused adopt-bg-unlisted, nothing is stopped or killed', async () => {
    const f = await setup();
    f.world.registry.push(regSession(BG_PID, EXT, { cwd: f.cwd, kind: 'bg' }));
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-bg-unlisted');
    expect(f.world.bgStops).toEqual([]);
    expect(f.world.terminated).toEqual([]);
    expect((await f.host.adoptCheck(EXT)).bg?.reason).toMatch(/does not list a live job/);
  });

  it('a supervisor that cannot be asked is said with its error', async () => {
    const f = await setup();
    f.world.registry.push(regSession(BG_PID, EXT, { cwd: f.cwd, kind: 'bg' }));
    f.world.bgListError = 'daemon down';
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-bg-unlisted');
    expect(error.reason).toMatch(/daemon down/);
  });

  it('the typed-confirmation kill route does not apply to a bg session (adopt-kill-not-needed), nothing is ended', async () => {
    const f = await setup();
    bgExternal(f);
    const error = await rejection(f.host.adopt(EXT, { stopProcess: { confirm: EXT.slice(0, 8) } }));
    expect(error.code).toBe('adopt-kill-not-needed');
    expect(f.world.bgStops).toEqual([]);
    expect(f.world.terminated).toEqual([]);
  });

  it('claude stop failing is adopt-bg-stop-failed, audited, with no pid signal and no record', async () => {
    const f = await setup();
    bgExternal(f);
    f.world.bgStopError = 'supervisor refused';
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-bg-stop-failed');
    expect(error.reason).toMatch(/supervisor refused/);
    expect(f.world.terminated).toEqual([]);
    expect(f.world.startOptions).toEqual([]);
    expect(f.audit()[0]?.outcome).toMatch(/^failed/);
  });

  it('a stop that leaves the process alive times out (switch-stop-timeout) and the Web session is NOT started', async () => {
    const f = await setup();
    bgExternal(f);
    f.world.bgStopIgnored = true;
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('switch-stop-timeout');
    expect(f.world.startOptions).toEqual([]);
  });

  it('a start that fails after the stop leaves an exited record (Resume is one click away)', async () => {
    const f = await setup();
    bgExternal(f);
    f.world.startError = new Error('spawn failed');
    const error = await rejection(f.host.adopt(EXT));
    expect(error.code).toBe('adopt-target-failed');
    expect(error.reason).toMatch(/was stopped \(claude stop\) but/);
    expect(f.world.bgStops).toEqual([JOB]);
  });
});
