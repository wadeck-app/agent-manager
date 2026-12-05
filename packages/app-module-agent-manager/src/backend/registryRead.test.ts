import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ProcessFacts, ProcessInspector } from '@wadeck-app/agent-manager-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readRegistry, useProcessInspector } from './registryRead.js';
import { makeModule } from './testKit.js';

// The pid-reuse check of decision 30 at the module level (research/proc-start.md): every registry read of the module goes through registryRead.ts. A fake inspector
// answers; nothing spawns PowerShell here and no real process is inspected.

const FT = '134392256073260642';
const OTHER_FT = '134392164939424371';
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'agent-manager-registry-read-'));
  process.env['AGENT_MANAGER_SESSIONS_DIR'] = dir;
});
afterEach(() => {
  useProcessInspector(undefined);
  delete process.env['AGENT_MANAGER_SESSIONS_DIR'];
  rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
});

function put(pid: number, procStart: string): void {
  writeFileSync(join(dir, `${pid}.json`), JSON.stringify({ pid, sessionId: `s-${pid}`, cwd: '/work/shop', version: '2.1.323', status: 'idle', statusUpdatedAt: 1_000, procStart }));
}

function inspectorOf(answers: Record<number, ProcessFacts>): ProcessInspector & { asked: (readonly number[])[] } {
  const asked: (readonly number[])[] = [];
  return {
    asked,
    inspect: (pids) => {
      asked.push(pids);
      return Promise.resolve(new Map(pids.map((pid) => [pid, answers[pid] ?? ({ state: 'absent', pid } as ProcessFacts)])));
    },
  };
}

describe('readRegistry', () => {
  it('without an inspector (the test default) the liveness stays pid-only', async () => {
    put(process.pid, FT);
    const result = await readRegistry(dir);
    expect(result.ok && result.sessions[0]).toMatchObject({ alive: true, livenessCheck: 'pid-only' });
  });

  it('with an inspector the procStart is compared: a reused pid is NOT alive, with the reason', async () => {
    put(process.pid, OTHER_FT);
    useProcessInspector(inspectorOf({ [process.pid]: { state: 'found', pid: process.pid, name: 'Docker Desktop', startFileTime: FT } }));
    const result = await readRegistry(dir);
    expect(result.ok && result.sessions[0]).toMatchObject({ alive: false, livenessCheck: 'proc-start', livenessDetail: expect.stringContaining('Docker Desktop') });
  });
});

describe('GET /sessions with the check on', () => {
  it('a matching start time is alive and proved; a reused pid is listed dead (hidden by default)', async () => {
    put(process.pid, FT);
    useProcessInspector(inspectorOf({ [process.pid]: { state: 'found', pid: process.pid, name: 'claude', startFileTime: FT } }));
    const proved = (await makeModule().call('GET', '/sessions')).body;
    expect(proved.sessions[0]).toMatchObject({ alive: true, livenessCheck: 'proc-start' });
    put(process.pid, OTHER_FT);
    const reused = (await makeModule().call('GET', '/sessions')).body;
    expect(reused.sessions).toEqual([]);
    const all = (await makeModule().call('GET', '/sessions?show=all')).body;
    expect(all.sessions[0]).toMatchObject({ alive: false, aliveText: 'dead', livenessCheck: 'proc-start', livenessDetail: expect.stringContaining('reused') });
  });

  it('an inspector that cannot answer leaves the session listed alive and says unknown with the reason (never proved by guess)', async () => {
    put(process.pid, FT);
    useProcessInspector({ inspect: (pids) => Promise.resolve(new Map(pids.map((pid) => [pid, { state: 'unknown', pid, reason: 'powershell.exe is not available' } as ProcessFacts]))) });
    const { body } = await makeModule().call('GET', '/sessions');
    expect(body.sessions[0]).toMatchObject({ alive: true, livenessCheck: 'unknown', livenessDetail: 'powershell.exe is not available' });
  });
});
