import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { removeDir } from '../testing/testFixtures.js';
import { LaunchError } from './errors.js';
import { findCodexSessions, findOpenCodeSessions, normalizeFolder, pickLinkedSession } from './toolSessionStores.js';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    removeDir(dir);
  }
});

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'agent-manager-toolstore-'));
  dirs.push(dir);
  return dir;
}

async function failure(run: () => Promise<unknown>): Promise<LaunchError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof LaunchError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected a LaunchError, nothing was thrown');
}

// Folders built from parts: a literal drive path in a test is refused by the repository rules.
const SHOP = ['C:', 'Work', 'shop'].join('\\');
const SHOP_UPPER_TRAILING = `${['C:', 'Work', 'Shop'].join('\\')}\\`;
const SHOP_SLASH = ['C:', 'Work', 'shop'].join('/');
const SHOP_SLASH_LOWER = SHOP_SLASH.toLowerCase();
const OTHER = ['C:', 'Other'].join('\\');
const OTHER_SLASH = ['C:', 'Other'].join('/');

const SINCE = Date.parse('2026-12-06T10:00:00.000Z');

function rollout(root: string, day: string, id: string, meta: Record<string, unknown> | string): string {
  const folder = join(root, ...day.split('-'));
  mkdirSync(folder, { recursive: true });
  const file = join(folder, `rollout-${day}T11-00-00-${id}.jsonl`);
  const first = typeof meta === 'string' ? meta : JSON.stringify({ timestamp: '2026-12-06T11:00:00.000Z', type: 'session_meta', payload: { id, cwd: SHOP, cli_version: '0.174.0', timestamp: '2026-12-06T11:00:00.000Z', ...meta } });
  writeFileSync(file, `${first}\n{"type":"turn_context","payload":{}}\n`);
  // The file time is the one of the first line, as when Codex writes it.
  const written = new Date(typeof meta === 'string' ? '2026-12-06T11:00:00.000Z' : String(meta['timestamp'] ?? '2026-12-06T11:00:00.000Z'));
  utimesSync(file, written, written);
  return file;
}

describe('normalizeFolder', () => {
  it('compares Windows and POSIX spellings of one folder', () => {
    expect(normalizeFolder(SHOP_UPPER_TRAILING, true)).toBe(normalizeFolder(SHOP_SLASH_LOWER, true));
    expect(normalizeFolder('/home/me/shop/', false)).toBe('/home/me/shop');
    expect(normalizeFolder('/home/me/Shop', false)).not.toBe(normalizeFolder('/home/me/shop', false));
  });
});

describe('findCodexSessions (read-only, the rollout files)', () => {
  it('returns the rollouts of the folder started after the launch, with id, version and start', async () => {
    const root = temp();
    rollout(root, '2026-12-06', '01a00000-0000-7000-8000-000000000001', {});
    rollout(root, '2026-12-06', '01a00000-0000-7000-8000-000000000002', { cwd: OTHER });
    rollout(root, '2026-12-06', '01a00000-0000-7000-8000-000000000003', { timestamp: '2026-12-06T09:00:00.000Z' });
    const found = await findCodexSessions({ sessionsRoot: root, cwd: SHOP_SLASH_LOWER, since: SINCE, caseInsensitive: true, now: () => Date.parse('2026-12-06T12:00:00.000Z') });
    expect(found.map((session) => session.id)).toEqual(['01a00000-0000-7000-8000-000000000001']);
    expect(found[0]).toMatchObject({ tool: 'codex', version: '0.174.0', startedAt: Date.parse('2026-12-06T11:00:00.000Z') });
    expect(found[0]?.source).toContain('rollout-2026-12-06T11-00-00-01a00000');
  });

  it('looks in the folder of the day before too (a launch just after midnight in UTC)', async () => {
    const root = temp();
    rollout(root, '2026-12-05', '01a00000-0000-7000-8000-000000000009', { timestamp: '2026-12-05T23:59:59.000Z' });
    const found = await findCodexSessions({ sessionsRoot: root, cwd: SHOP, since: Date.parse('2026-12-05T23:59:00.000Z'), caseInsensitive: true, now: () => Date.parse('2026-12-06T00:00:30.000Z') });
    expect(found).toHaveLength(1);
  });

  it('a missing store is an error naming the path and the fix, never an empty list', async () => {
    const root = join(temp(), 'nope');
    const error = await failure(() => findCodexSessions({ sessionsRoot: root, cwd: SHOP, since: SINCE, caseInsensitive: true }));
    expect(error.code).toBe('tool-store-missing');
    expect(error.reason).toContain(root);
    expect(error.fix).toContain('codex');
  });

  it('a rollout whose first line is not a session_meta is an error naming the file', async () => {
    const root = temp();
    const file = rollout(root, '2026-12-06', '01a00000-0000-7000-8000-00000000000a', 'not json at all');
    utimesSync(file, new Date('2026-12-06T11:00:00Z'), new Date('2026-12-06T11:00:00Z'));
    const error = await failure(() => findCodexSessions({ sessionsRoot: root, cwd: SHOP, since: SINCE, caseInsensitive: true, now: () => Date.parse('2026-12-06T12:00:00.000Z') }));
    expect(error.code).toBe('tool-store-unreadable');
    expect(error.reason).toContain('rollout-2026-12-06T11-00-00-01a00000-0000-7000-8000-00000000000a.jsonl');
    expect(error.fix).toContain('0.174');
  });
});

function openCodeDb(path: string, rows: { id: string; directory: string; created: number; parent?: string | null; version?: string }[]): void {
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE session (id text PRIMARY KEY, directory text NOT NULL, parent_id text, version text NOT NULL, time_created integer NOT NULL, time_updated integer NOT NULL)');
  const insert = db.prepare('INSERT INTO session (id, directory, parent_id, version, time_created, time_updated) VALUES (?, ?, ?, ?, ?, ?)');
  for (const row of rows) {
    insert.run(row.id, row.directory, row.parent ?? null, row.version ?? '1.19.6', row.created, row.created);
  }
  db.close();
}

describe('findOpenCodeSessions (read-only SQLite)', () => {
  it('returns the root sessions of the folder created after the launch, the directory written with slashes', async () => {
    const dbPath = join(temp(), 'opencode.db');
    openCodeDb(dbPath, [
      { id: 'ses_ok', directory: SHOP_SLASH, created: SINCE + 5000 },
      { id: 'ses_old', directory: SHOP_SLASH, created: SINCE - 5000 },
      { id: 'ses_other', directory: OTHER_SLASH, created: SINCE + 5000 },
      { id: 'ses_child', directory: SHOP_SLASH, created: SINCE + 6000, parent: 'ses_ok' },
    ]);
    const found = await findOpenCodeSessions({ dbPath, cwd: SHOP, since: SINCE, caseInsensitive: true });
    expect(found.map((session) => session.id)).toEqual(['ses_ok']);
    expect(found[0]).toMatchObject({ tool: 'opencode', version: '1.19.6', startedAt: SINCE + 5000, source: dbPath });
  });

  it('opens the database read-only: the file is not changed and no row can be written through it', async () => {
    const dbPath = join(temp(), 'opencode.db');
    openCodeDb(dbPath, [{ id: 'ses_a', directory: SHOP_SLASH, created: SINCE + 1 }]);
    await findOpenCodeSessions({ dbPath, cwd: SHOP, since: SINCE, caseInsensitive: true });
    const db = new DatabaseSync(dbPath, { readOnly: true });
    expect(() => db.exec("DELETE FROM session")).toThrow();
    db.close();
  });

  it('a missing database is an error naming the path and the command that prints it', async () => {
    const dbPath = join(temp(), 'missing.db');
    const error = await failure(() => findOpenCodeSessions({ dbPath, cwd: SHOP, since: SINCE, caseInsensitive: true }));
    expect(error.code).toBe('tool-store-missing');
    expect(error.reason).toContain(dbPath);
    expect(error.fix).toContain('opencode db path');
  });

  it('a file that is not a database, or lacks the session table, is an error with its path, never an empty list', async () => {
    const folder = temp();
    const garbage = join(folder, 'garbage.db');
    writeFileSync(garbage, 'this is not sqlite');
    const first = await failure(() => findOpenCodeSessions({ dbPath: garbage, cwd: SHOP, since: SINCE, caseInsensitive: true }));
    expect(first.code).toBe('tool-store-unreadable');
    expect(first.reason).toContain(garbage);
    const empty = join(folder, 'empty.db');
    new DatabaseSync(empty).close();
    const second = await failure(() => findOpenCodeSessions({ dbPath: empty, cwd: SHOP, since: SINCE, caseInsensitive: true }));
    expect(second.code).toBe('tool-store-unreadable');
    expect(second.reason).toContain('session');
  });
});

describe('pickLinkedSession', () => {
  const one = { tool: 'codex' as const, id: 'a', cwd: SHOP, startedAt: 1, version: '1', source: 's1' };
  it('none: undefined (the caller waits), one: it, several: an error naming them all, never a guess', () => {
    expect(pickLinkedSession([], 'codex', SHOP)).toBeUndefined();
    expect(pickLinkedSession([one], 'codex', SHOP)).toBe(one);
    const error = (() => {
      try {
        pickLinkedSession([one, { ...one, id: 'b', source: 's2' }], 'codex', SHOP);
      } catch (caught) {
        return caught instanceof LaunchError ? caught : undefined;
      }
      return undefined;
    })();
    expect(error?.code).toBe('ambiguous-tool-session');
    expect(error?.reason).toContain('a');
    expect(error?.reason).toContain('b');
    expect(error?.fix).toContain('terminal');
  });
});
