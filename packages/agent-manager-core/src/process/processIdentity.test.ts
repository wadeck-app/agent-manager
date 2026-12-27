import { afterEach, describe, expect, it } from 'vitest';
import { applyIdentity, createProcessInspector, fileTimeToIso, isClaudeProcessName, judgeIdentity, parseWindowsOutput, proveKillTarget, terminateProcess } from './processIdentity.js';
import type { CommandResult, CommandRunner, ProcessFacts } from './processIdentity.js';
import { readSessionRegistry } from '../registry/readSessionRegistry.js';
import type { Session } from '../registry/session.js';
import { makeRegistryDir, registryEntry, removeDir } from '../testing/testFixtures.js';

/*
 * Mock tests of the pid-reuse check (decision 30, research/proc-start.md). No process is inspected or ended: every OS question goes through a fake runner or a
 * fake signal function. The FILETIMEs below are the shape measured on Windows (registry procStart == Get-Process StartTime.ToFileTimeUtc()).
 */

const FT = '134392256073260642';
const found = (pid: number, name = 'claude', startFileTime = FT): ProcessFacts => ({ state: 'found', pid, name, startFileTime });

interface Call {
  file: string;
  args: readonly string[];
}

function fakeRunner(answer: CommandResult | Error): { run: CommandRunner; calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    run: (file, args) => {
      calls.push({ file, args });
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
  };
}

describe('parseWindowsOutput', () => {
  it('reads found, unreadable and absent pids', () => {
    const facts = parseWindowsOutput([10, 11, 12], `10|claude|${FT}\r\n11|System|ERR:Access is denied\r\n`);
    expect(facts.get(10)).toEqual(found(10));
    expect(facts.get(11)).toMatchObject({ state: 'unknown', reason: expect.stringContaining('Access is denied') });
    expect(facts.get(12)).toEqual({ state: 'absent', pid: 12 });
  });

  it('ignores a line for a pid that was not asked', () => {
    expect(parseWindowsOutput([10], `99|claude|${FT}\n`).get(10)).toEqual({ state: 'absent', pid: 10 });
  });
});

describe('createProcessInspector', () => {
  it('asks PowerShell once for all the pids, with an argv array and the pids only as integers', async () => {
    const { run, calls } = fakeRunner({ code: 0, stdout: `10|claude|${FT}\n`, stderr: '' });
    const facts = await createProcessInspector({ platform: 'win32', run }).inspect([10, 11, 10]);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.file).toBe('powershell.exe');
    expect(calls[0]!.args.at(-1)).toContain('Get-Process -Id 10,11 ');
    expect(facts.get(10)).toEqual(found(10));
    expect(facts.get(11)).toEqual({ state: 'absent', pid: 11 });
  });

  it('does not spawn anything for no pid', async () => {
    const { run, calls } = fakeRunner(new Error('must not run'));
    expect((await createProcessInspector({ platform: 'win32', run }).inspect([])).size).toBe(0);
    expect(calls).toHaveLength(0);
  });

  it('rejects a pid that is not a positive integer (nothing reaches the script)', async () => {
    const { run } = fakeRunner({ code: 0, stdout: '', stderr: '' });
    await expect(createProcessInspector({ platform: 'win32', run }).inspect([Number.NaN])).rejects.toThrow('positive integer');
    await expect(createProcessInspector({ platform: 'win32', run }).inspect([0])).rejects.toThrow('positive integer');
  });

  it('reuses an answer for the ttl and asks again when fresh is requested', async () => {
    let now = 1000;
    const { run, calls } = fakeRunner({ code: 0, stdout: `10|claude|${FT}\n`, stderr: '' });
    const inspector = createProcessInspector({ platform: 'win32', run, clock: () => now, ttlMs: 5000 });
    await inspector.inspect([10]);
    now += 4000;
    await inspector.inspect([10]);
    expect(calls).toHaveLength(1);
    await inspector.inspect([10], { fresh: true });
    expect(calls).toHaveLength(2);
    now += 6000;
    await inspector.inspect([10]);
    expect(calls).toHaveLength(3);
  });

  it('a failed question is unknown for every pid, with the reason and the way out, and is not cached', async () => {
    const { run, calls } = fakeRunner(new Error('spawn powershell.exe ENOENT'));
    const inspector = createProcessInspector({ platform: 'win32', run });
    const facts = await inspector.inspect([10]);
    expect(facts.get(10)).toMatchObject({ state: 'unknown', reason: expect.stringContaining('ENOENT') });
    await inspector.inspect([10]);
    expect(calls).toHaveLength(2);
  });

  it('a non-zero exit is unknown, never absent', async () => {
    const { run } = fakeRunner({ code: 1, stdout: '', stderr: 'boom' });
    expect((await createProcessInspector({ platform: 'win32', run }).inspect([10])).get(10)).toMatchObject({ state: 'unknown', reason: expect.stringContaining('code 1') });
  });

  it('another platform is unknown with the reason (the format was not measured), and runs nothing', async () => {
    const { run, calls } = fakeRunner(new Error('must not run'));
    const facts = await createProcessInspector({ platform: 'linux', run }).inspect([10]);
    expect(facts.get(10)).toMatchObject({ state: 'unknown', reason: expect.stringContaining('Windows only') });
    expect(calls).toHaveLength(0);
  });
});

describe('judgeIdentity', () => {
  it('matches the same FILETIME, and a difference under the tolerance', () => {
    expect(judgeIdentity(FT, found(10))).toMatchObject({ verdict: 'match', name: 'claude' });
    expect(judgeIdentity(String(BigInt(FT) + 5_000_000n), found(10))).toMatchObject({ verdict: 'match' });
  });

  it('a start time that differs is a mismatch naming the new program (pid reuse)', () => {
    const verdict = judgeIdentity('134392164939424371', found(10, 'Docker Desktop'));
    expect(verdict).toMatchObject({ verdict: 'mismatch', reason: expect.stringContaining('Docker Desktop') });
  });

  it('no procStart, a procStart that is not a FILETIME, or an unreadable process is unknown, never match', () => {
    expect(judgeIdentity(undefined, found(10)).verdict).toBe('unknown');
    expect(judgeIdentity('yesterday', found(10)).verdict).toBe('unknown');
    expect(judgeIdentity(FT, { state: 'unknown', pid: 10, reason: 'denied' })).toEqual({ verdict: 'unknown', reason: 'denied' });
  });

  it('a process that is gone is absent', () => {
    expect(judgeIdentity(FT, { state: 'absent', pid: 10 }).verdict).toBe('absent');
  });

  it('converts a FILETIME to a date', () => {
    expect(fileTimeToIso(FT)).toBe('2026-11-15T14:13:27.326Z');
  });
});

describe('proveKillTarget', () => {
  it('proves a claude process whose start time matches', () => {
    expect(proveKillTarget(FT, found(10))).toMatchObject({ ok: true, name: 'claude' });
    expect(proveKillTarget(FT, found(10, 'CLAUDE'))).toMatchObject({ ok: true });
  });

  it('refuses a process that is not claude even when the time matches', () => {
    expect(proveKillTarget(FT, found(10, 'node'))).toMatchObject({ ok: false, reason: expect.stringContaining('not a claude program') });
  });

  it('refuses a reused pid, a gone process and an unproved identity, each with its reason', () => {
    expect(proveKillTarget('134392164939424371', found(10))).toMatchObject({ ok: false, reason: expect.stringContaining('reused') });
    expect(proveKillTarget(FT, { state: 'absent', pid: 10 })).toMatchObject({ ok: false });
    expect(proveKillTarget(undefined, found(10))).toMatchObject({ ok: false, reason: expect.stringContaining('cannot be proved') });
  });

  it('knows the claude program names', () => {
    expect(isClaudeProcessName('claude')).toBe(true);
    expect(isClaudeProcessName('claude.exe')).toBe(true);
    expect(isClaudeProcessName('claude-code-helper')).toBe(false);
    expect(isClaudeProcessName('node')).toBe(false);
  });
});

describe('applyIdentity', () => {
  const base: Session = { file: '10.json', pid: 10, sessionId: 's', cwd: '/w', folder: 'w', status: 'idle', statusGroup: 'idle', alive: true, livenessCheck: 'pid-only', procStart: FT };

  it('match: alive, proc-start', () => {
    expect(applyIdentity(base, found(10))).toMatchObject({ alive: true, livenessCheck: 'proc-start' });
  });

  it('mismatch: NOT alive, with the reason', () => {
    expect(applyIdentity(base, found(10, 'Docker Desktop', '134392164939424371'))).toMatchObject({ alive: false, livenessCheck: 'proc-start', livenessDetail: expect.stringContaining('reused') });
  });

  it('unknown: alive by the pid, flagged unknown with the reason', () => {
    expect(applyIdentity(base, { state: 'unknown', pid: 10, reason: 'no powershell' })).toMatchObject({ alive: true, livenessCheck: 'unknown', livenessDetail: 'no powershell' });
  });
});

describe('readSessionRegistry with an inspector', () => {
  const dirs: string[] = [];
  afterEach(() => {
    dirs.splice(0).forEach(removeDir);
  });
  const dirWith = (files: Record<string, Record<string, unknown>>): string => {
    const dir = makeRegistryDir(files);
    dirs.push(dir);
    return dir;
  };

  it('a reused pid is not alive and says so; a matching one is proved; the two are asked in ONE call', async () => {
    const dir = dirWith({
      '100.json': registryEntry(100, { sessionId: 'aaaaaaaa-1111-4222-8333-444455556666', procStart: FT }),
      '200.json': registryEntry(200, { sessionId: 'bbbbbbbb-1111-4222-8333-444455556666', procStart: '134392164939424371' }),
    });
    const asked: (readonly number[])[] = [];
    const inspector = {
      inspect: (pids: readonly number[]): Promise<Map<number, ProcessFacts>> => {
        asked.push(pids);
        return Promise.resolve(new Map<number, ProcessFacts>([[100, found(100)], [200, found(200, 'Docker Desktop')]]));
      },
    };
    const result = await readSessionRegistry(dir, { isAlive: () => true, inspector });
    expect(asked).toEqual([[100, 200]]);
    if (!result.ok) {
      throw new Error('registry unreadable');
    }
    expect(result.sessions.map((s) => [s.pid, s.alive, s.livenessCheck])).toEqual([[100, true, 'proc-start'], [200, false, 'proc-start']]);
  });

  it('asks nothing for dead pids and without an inspector stays pid-only', async () => {
    const dir = dirWith({ '100.json': registryEntry(100) });
    let asked = 0;
    const inspector = { inspect: (): Promise<Map<number, ProcessFacts>> => ((asked += 1), Promise.resolve(new Map())) };
    const dead = await readSessionRegistry(dir, { isAlive: () => false, inspector });
    expect(asked).toBe(0);
    expect(dead.ok && dead.sessions[0]).toMatchObject({ alive: false, livenessCheck: 'pid-only' });
    const plain = await readSessionRegistry(dir, { isAlive: () => true });
    expect(plain.ok && plain.sessions[0]).toMatchObject({ alive: true, livenessCheck: 'pid-only' });
  });

  it('an inspector that throws makes every live session unknown (alive by pid, with the reason), the read still succeeds', async () => {
    const dir = dirWith({ '100.json': registryEntry(100) });
    const inspector = { inspect: (): Promise<Map<number, ProcessFacts>> => Promise.reject(new Error('kaput')) };
    const result = await readSessionRegistry(dir, { isAlive: () => true, inspector });
    expect(result.ok && result.sessions[0]).toMatchObject({ alive: true, livenessCheck: 'unknown', livenessDetail: expect.stringContaining('kaput') });
  });

  it('a file without procStart is unknown, not proved', async () => {
    const dir = dirWith({ '100.json': registryEntry(100, { procStart: undefined }) });
    const inspector = { inspect: (): Promise<Map<number, ProcessFacts>> => Promise.resolve(new Map([[100, found(100)]])) };
    const result = await readSessionRegistry(dir, { isAlive: () => true, inspector });
    expect(result.ok && result.sessions[0]).toMatchObject({ livenessCheck: 'unknown', livenessDetail: expect.stringContaining('no procStart') });
  });
});

describe('terminateProcess', () => {
  it('Windows: taskkill /PID n /T /F through an argv array', async () => {
    const { run, calls } = fakeRunner({ code: 0, stdout: 'SUCCESS', stderr: '' });
    await terminateProcess(4242, { platform: 'win32', run });
    expect(calls).toEqual([{ file: 'taskkill', args: ['/PID', '4242', '/T', '/F'] }]);
  });

  it('Windows: a refusal of taskkill is an error with its own words', async () => {
    const { run } = fakeRunner({ code: 1, stdout: '', stderr: 'ERROR: Access is denied.' });
    await expect(terminateProcess(4242, { platform: 'win32', run })).rejects.toThrow('Access is denied');
  });

  it('refuses a pid that is not above 1 (never a group, never init)', async () => {
    await expect(terminateProcess(1, { platform: 'win32' })).rejects.toThrow(RangeError);
    await expect(terminateProcess(-5, { platform: 'linux' })).rejects.toThrow(RangeError);
    await expect(terminateProcess(2.5, { platform: 'linux' })).rejects.toThrow(RangeError);
  });

  it('elsewhere: SIGTERM, and no SIGKILL when the process ends within the grace', async () => {
    const signals: string[] = [];
    let alive = true;
    await terminateProcess(4242, {
      platform: 'linux',
      kill: (_pid, signal) => {
        signals.push(signal);
      },
      isAlive: () => alive,
      sleep: () => {
        alive = false;
        return Promise.resolve();
      },
    });
    expect(signals).toEqual(['SIGTERM']);
  });

  it('elsewhere: SIGKILL after the grace when the process stays', async () => {
    const signals: string[] = [];
    await terminateProcess(4242, { platform: 'linux', kill: (_pid, signal) => void signals.push(signal), isAlive: () => true, sleep: () => Promise.resolve(), graceMs: 300 });
    expect(signals).toEqual(['SIGTERM', 'SIGKILL']);
  });
});
