import { mkdirSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NOT_SENSITIVE_OLDER_READ_ROUTES } from '../commons/routeClasses.js';
import { ID, putSession, useSandbox } from './apiFixtures.js';
import { createDaemonApi } from './daemon/daemonApi.js';
import { ownedView, startFakeDaemon } from './daemon/fakeDaemon.js';
import type { FakeDaemon } from './daemon/fakeDaemon.js';
import { clearOlderCache } from './olderRoutes.js';
import { makeModule } from './testKit.js';

const box = useSandbox();
const DAY = 86_400_000;
let daemon: FakeDaemon | undefined;
let work: string;

beforeEach(() => {
  clearOlderCache();
  work = join(box.data, 'work');
  mkdirSync(work, { recursive: true });
});
afterEach(async () => {
  await daemon?.stop();
  daemon = undefined;
});

const mod = () => makeModule({ dataDir: box.data, options: { daemon: createDaemonApi({ cacheMs: 0, timeoutMs: 3000 }) } });
const ask = (query = '') => mod().call('GET', `/sessions/older${query}`);
const idsOf = (body: { rows: { sessionId: string }[] }): string[] => body.rows.map((row) => row.sessionId);

/** A transcript `<projects>/<folder>/<id>.jsonl` aged `ageDays`; the lines are the given entries. */
function transcript(id: string, entries: object[], options: { folder?: string; ageDays?: number; sub?: string } = {}): string {
  const dir = join(box.projects, options.folder ?? 'proj-a', ...(options.sub === undefined ? [] : [options.sub]));
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${id}.jsonl`);
  writeFileSync(file, entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n');
  const at = new Date(Date.now() - (options.ageDays ?? 1) * DAY);
  utimesSync(file, at, at);
  return file;
}
const prompt = (text: string, cwd = work) => ({ type: 'user', cwd, message: { role: 'user', content: text } });

describe('GET /sessions/older', () => {
  it('is registered, not PIN-protected, and listed as a documented not-sensitive read', () => {
    const registered = mod().registered.filter((route) => route.key.startsWith('GET /sessions/older'));
    expect(registered).toEqual([{ key: 'GET /sessions/older', effect: undefined }]);
    expect(NOT_SENSITIVE_OLDER_READ_ROUTES).toEqual(['GET /sessions/older']);
  });

  it('lists a resumable session with its facts, newest first', async () => {
    transcript(ID(1), [prompt('first old one'), { type: 'ai-title', aiTitle: 'Old title' }], { ageDays: 3 });
    transcript(ID(2), [prompt('fix  the\nbug'), { type: 'assistant', message: { model: 'claude-x', content: [{ type: 'text', text: 'ASSISTANT SECRET' }] } }, { type: 'custom-title', customTitle: 'Renamed' }], { ageDays: 1 });
    const { status, body } = await ask();
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: true, days: 14, total: 2, truncated: false, registryProblem: null, unreadableFolders: 0 });
    expect(idsOf(body)).toEqual([ID(2), ID(1)]);
    expect(body.rows[0]).toMatchObject({ cwd: work, project: 'work', title: 'Renamed', firstMessage: 'fix the bug', model: 'claude-x', cwdExists: true, resumable: true });
    expect(body.rows[0].blockedReason).toBeUndefined();
    expect(body.rows[0].sizeBytes).toBeGreaterThan(0);
    expect(Date.parse(body.rows[0].lastActivityAt)).toBeLessThan(Date.now());
    expect(JSON.stringify(body)).not.toMatch(/ASSISTANT SECRET/);
  });

  it('window: older than days is out, days is clamped to 1..30 and defaults to 14', async () => {
    transcript(ID(1), [prompt('a')], { ageDays: 2 });
    transcript(ID(2), [prompt('b')], { ageDays: 20 });
    transcript(ID(3), [prompt('c')], { ageDays: 40 });
    expect(idsOf((await ask('')).body)).toEqual([ID(1)]);
    expect(idsOf((await ask('?days=1')).body)).toEqual([]);
    expect(idsOf((await ask('?days=0')).body)).toEqual([]);
    expect(idsOf((await ask('?days=25')).body)).toEqual([ID(1), ID(2)]);
    expect((await ask('?days=999')).body).toMatchObject({ days: 30, total: 2 });
    expect((await ask('?days=abc')).body.days).toBe(14);
  });

  it('cap: 200 rows, total and truncated say the rest', async () => {
    for (let n = 1; n <= 203; n += 1) {
      transcript(ID(n), [prompt('x')], { ageDays: 1 + n / 1000 });
    }
    const { body } = await ask();
    expect(body.rows).toHaveLength(200);
    expect(body).toMatchObject({ total: 203, truncated: true });
    expect(body.rows[0].sessionId).toBe(ID(1));
  });

  it('drops the sessions alive in the registry, keeps a dead one', async () => {
    const alive = putSession(box, process.pid);
    const dead = ID(77);
    transcript(alive, [prompt('alive')]);
    transcript(dead, [prompt('dead')]);
    putSession(box, 2_147_483_000, { sessionId: dead });
    const { body } = await ask();
    expect(idsOf(body)).toEqual([dead]);
    expect(body.registryProblem).toBeNull();
  });

  it('drops the sessions the daemon owns; the daemon answering means ownedUnknown is false', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.sessions.push(ownedView({ id: ID(5) }));
    daemon.publish();
    transcript(ID(5), [prompt('owned')]);
    transcript(ID(6), [prompt('free')]);
    const { body } = await ask();
    expect(idsOf(body)).toEqual([ID(6)]);
    expect(body).toMatchObject({ ownedUnknown: false, ownedError: null });
  });

  it('daemon down: the rows are kept, ownedUnknown and the error say so', async () => {
    transcript(ID(5), [prompt('maybe owned')]);
    const { body } = await ask();
    expect(body.rows).toHaveLength(1);
    expect(body.ownedUnknown).toBe(true);
    expect(body.ownedError).toMatchObject({ code: expect.any(String), hint: expect.any(String) });
  });

  it('unreadable registry: registryProblem, rows kept', async () => {
    process.env['AGENT_MANAGER_SESSIONS_DIR'] = join(box.registry, 'missing');
    transcript(ID(1), [prompt('x')]);
    const { body } = await ask();
    expect(body.rows).toHaveLength(1);
    expect(body.registryProblem).toMatchObject({ code: 'missing-dir', hint: expect.stringContaining('AGENT_MANAGER_SESSIONS_DIR') });
  });

  it('projects folder missing: an actionable error naming AGENT_MANAGER_PROJECTS_DIR', async () => {
    process.env['AGENT_MANAGER_PROJECTS_DIR'] = join(box.projects, 'nope');
    const { status, body } = await ask();
    expect(status).toBe(404);
    expect(body).toMatchObject({ ok: false, error: { code: 'projects-dir-missing', hint: expect.stringContaining('AGENT_MANAGER_PROJECTS_DIR') } });
  });

  it('ignores subagent folders, non-jsonl files and ids that are not ids', async () => {
    transcript(ID(1), [prompt('main')]);
    transcript(ID(2), [prompt('sub')], { sub: join(ID(1), 'subagents') });
    transcript('bad.id', [prompt('dotted')]);
    transcript('x'.repeat(129), [prompt('long')]);
    writeFileSync(join(box.projects, 'proj-a', `${ID(3)}.txt`), 'x');
    writeFileSync(join(box.projects, 'loose.jsonl'), '{}');
    expect(idsOf((await ask()).body)).toEqual([ID(1)]);
  });

  it('one row per id: the newest file wins', async () => {
    transcript(ID(1), [prompt('older copy')], { folder: 'proj-a', ageDays: 5 });
    transcript(ID(1), [prompt('newer copy')], { folder: 'proj-b', ageDays: 1 });
    const { body } = await ask();
    expect(body.total).toBe(1);
    expect(body.rows[0].firstMessage).toBe('newer copy');
  });

  it('blocked rows: no cwd, cwd missing', async () => {
    transcript(ID(1), [{ type: 'user', message: { content: 'no cwd' } }]);
    transcript(ID(2), [prompt('gone', join(box.data, 'deleted-folder'))]);
    const { body } = await ask();
    const by = (id: string) => body.rows.find((row: { sessionId: string }) => row.sessionId === id);
    expect(by(ID(1))).toMatchObject({ resumable: false, blockedReason: 'no-cwd', cwdExists: false, project: '' });
    expect(by(ID(2))).toMatchObject({ resumable: false, blockedReason: 'cwd-missing', cwdExists: false, project: 'deleted-folder' });
  });

  it('a transcript that cannot be read as a file is an unreadable row', async () => {
    // A folder named like a transcript is not a file: it is not listed at all (direct *.jsonl files only).
    mkdirSync(join(box.projects, 'proj-a', `${ID(3)}.jsonl`), { recursive: true });
    transcript(ID(4), [prompt('ok')]);
    expect(idsOf((await ask()).body)).toEqual([ID(4)]);
  });

  it('an empty transcript is a no-cwd row; an unchanged file (path, mtime, size) is served from the cache', async () => {
    const file = transcript(ID(1), [prompt('first')]);
    const before = (await ask()).body.rows[0];
    expect(before).toMatchObject({ resumable: true, firstMessage: 'first' });
    // Same size, same mtime, other content: the cached summary is served.
    const size = before.sizeBytes as number;
    const at = statSync(file).mtime;
    writeFileSync(file, 'x'.repeat(size));
    utimesSync(file, at, at);
    expect((await ask()).body.rows[0].firstMessage).toBe('first');
    // Another mtime: read again.
    const later = new Date(Date.now() - 2 * DAY);
    utimesSync(file, later, later);
    expect((await ask()).body.rows[0]).toMatchObject({ blockedReason: 'no-cwd', firstMessage: '' });
    writeFileSync(file, '');
    utimesSync(file, later, later);
    expect((await ask()).body.rows[0]).toMatchObject({ blockedReason: 'no-cwd', sizeBytes: 0 });
  });

  it('answers no path of a transcript or of the projects folder', async () => {
    transcript(ID(1), [prompt('hello')]);
    const text = JSON.stringify((await ask()).body);
    expect(text).not.toContain(box.projects);
    expect(text).not.toContain('.jsonl');
    expect(text).not.toContain('proj-a');
  });
});
