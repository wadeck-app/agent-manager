import { open, readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { getErrorMessage } from '../util/errors.js';
import { LaunchError } from './errors.js';
import { asRecord } from '../reply/hc/hcRunner.js';
import type { OtherTool } from './toolArgs.js';

/*
 * Read-only readers of the session stores of OpenCode and Codex (#189, T-29 (c) and (d), research/other-harness-launch.md section 6). They answer one question:
 * which session of the tool started in this folder after this moment. Nothing is written, nothing is guessed: a store that is missing, locked or in a
 * layout this code does not know is an error naming its path, never an empty list. Both tools write their session ONLY when the first message exists
 * (measured: an idle OpenCode TUI and an idle Codex TUI created nothing in 15 s), so a launch without a first message has nothing to find.
 *
 *  - Codex: `~/.codex/sessions/YYYY/MM/DD/rollout-<local time>-<uuid>.jsonl`, first line `session_meta` with payload id, cwd, cli_version, timestamp.
 *  - OpenCode: SQLite `~/.local/share/opencode/opencode.db` (`opencode db path`), table `session` (id, directory with slashes, parent_id, version,
 *    time_created in epoch ms), opened with `node:sqlite` in read-only mode (Node 22.13+, no dependency, no warning on Node 24, measured).
 */

export interface ToolSessionFacts {
  tool: OtherTool;
  /** The id the tool gives the session (Codex uuid, OpenCode `ses_...`). */
  id: string;
  cwd: string;
  /** Epoch ms of the creation. */
  startedAt: number;
  /** The version of the tool that wrote it. */
  version: string;
  /** The rollout file or the database path. */
  source: string;
}

export interface StoreQuery {
  cwd: string;
  /** Epoch ms of the launch: sessions created before are ignored. */
  since: number;
  /** True on Windows: folders compare without case. */
  caseInsensitive: boolean;
}

export interface CodexQuery extends StoreQuery {
  /** Default `~/.codex/sessions`. */
  sessionsRoot?: string;
  now?: () => number;
}

export interface OpenCodeQuery extends StoreQuery {
  /** Default `~/.local/share/opencode/opencode.db`. */
  dbPath?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** The first line of a rollout carries the whole base instructions of Codex (about 20 KB measured): read this much to find its end. */
const FIRST_LINE_BYTES = 512 * 1024;

/** Backslashes to slashes, no trailing slash, lower case when the file system is case-insensitive. */
export function normalizeFolder(folder: string, caseInsensitive: boolean): string {
  const slashed = folder.replace(/\\/g, '/').replace(/\/+$/, '');
  return caseInsensitive ? slashed.toLowerCase() : slashed;
}

export function defaultCodexSessionsRoot(): string {
  return join(homedir(), '.codex', 'sessions');
}

export function defaultOpenCodeDbPath(): string {
  return join(homedir(), '.local', 'share', 'opencode', 'opencode.db');
}

function dayFolders(since: number, now: number): string[][] {
  // Codex names its day folders with the LOCAL date: scan one day more on each side of the UTC days between the launch and now.
  const days: string[][] = [];
  for (let at = since - 2 * DAY_MS; at <= now + DAY_MS; at += DAY_MS) {
    const date = new Date(at).toISOString().slice(0, 10).split('-');
    days.push(date);
  }
  return days;
}

async function readFirstLine(path: string): Promise<string | undefined> {
  const handle = await open(path, 'r');
  try {
    const buffer = Buffer.alloc(FIRST_LINE_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, FIRST_LINE_BYTES, 0);
    const text = buffer.subarray(0, bytesRead).toString('utf8');
    const end = text.indexOf('\n');
    if (end === -1) {
      return bytesRead < FIRST_LINE_BYTES ? text : undefined;
    }
    return text.slice(0, end);
  } finally {
    await handle.close();
  }
}

function unreadableRollout(path: string, why: string): LaunchError {
  return new LaunchError('tool-store-unreadable', `the Codex session file ${path} cannot be read as a rollout (${why})`, 'its format may have changed (agent-manager knows Codex 0.174: first line type session_meta); update agent-manager, or check the file; the Codex terminal was left running, answer in it');
}

async function codexFacts(path: string): Promise<ToolSessionFacts> {
  let line: string | undefined;
  try {
    line = await readFirstLine(path);
  } catch (error) {
    throw unreadableRollout(path, getErrorMessage(error));
  }
  if (line === undefined) {
    throw unreadableRollout(path, `no end of the first line within ${FIRST_LINE_BYTES} bytes`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch (error) {
    throw unreadableRollout(path, `the first line is not JSON: ${getErrorMessage(error)}`);
  }
  const record = asRecord(parsed);
  const payload = record?.['payload'];
  const meta = asRecord(payload);
  const id = meta?.['id'];
  const cwd = meta?.['cwd'];
  const version = meta?.['cli_version'];
  const stamp = typeof meta?.['timestamp'] === 'string' ? Date.parse(meta['timestamp']) : typeof record?.['timestamp'] === 'string' ? Date.parse(record['timestamp']) : Number.NaN;
  if (record?.['type'] !== 'session_meta' || typeof id !== 'string' || typeof cwd !== 'string' || typeof version !== 'string' || Number.isNaN(stamp)) {
    throw unreadableRollout(path, 'the first line is not a session_meta with id, cwd, cli_version and timestamp');
  }
  return { tool: 'codex', id, cwd, startedAt: stamp, version, source: path };
}

/** The Codex sessions of the folder created at or after `since`, oldest first. */
export async function findCodexSessions(query: CodexQuery): Promise<ToolSessionFacts[]> {
  const root = query.sessionsRoot ?? defaultCodexSessionsRoot();
  try {
    await stat(root);
  } catch (error) {
    throw new LaunchError('tool-store-missing', `the Codex session folder ${root} cannot be read (${getErrorMessage(error)})`, 'run codex once in a terminal (it creates the folder at its first message), or check that Codex is installed (codex --version)');
  }
  const wanted = normalizeFolder(query.cwd, query.caseInsensitive);
  const found: ToolSessionFacts[] = [];
  for (const day of dayFolders(query.since, (query.now ?? Date.now)())) {
    const folder = join(root, ...day);
    let names: string[];
    try {
      names = await readdir(folder);
    } catch (error) {
      // A day without sessions has no folder: normal. Any other failure is a real one.
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        continue;
      }
      throw new LaunchError('tool-store-unreadable', `the Codex session folder ${folder} cannot be listed (${getErrorMessage(error)})`, 'check the permissions of the folder, then retry');
    }
    for (const name of names.filter((entry) => entry.startsWith('rollout-') && entry.endsWith('.jsonl'))) {
      const path = join(folder, name);
      // A file last written before the launch cannot be a session started after it: not read.
      if ((await stat(path)).mtimeMs < query.since) {
        continue;
      }
      const facts = await codexFacts(path);
      if (facts.startedAt >= query.since && normalizeFolder(facts.cwd, query.caseInsensitive) === wanted) {
        found.push(facts);
      }
    }
  }
  return found.sort((a, b) => a.startedAt - b.startedAt);
}

interface SqliteDatabase {
  prepare(sql: string): { all(...values: (string | number)[]): unknown[] };
  close(): void;
}
interface SqliteModule {
  DatabaseSync: new (path: string, options: { readOnly: boolean; timeout: number }) => SqliteDatabase;
}

async function loadSqlite(): Promise<SqliteModule> {
  try {
    // A variable specifier keeps bundlers from resolving the built-in at build time.
    const specifier = 'node:sqlite';
    return (await import(specifier)) as SqliteModule;
  } catch (error) {
    throw new LaunchError('tool-store-unreadable', `this Node.js (${process.version}) has no node:sqlite, needed to read the OpenCode database read-only (${getErrorMessage(error)})`, 'run agent-manager with Node.js 24 or later');
  }
}

function numberOf(value: unknown): number | undefined {
  return typeof value === 'number' ? value : typeof value === 'bigint' ? Number(value) : undefined;
}

/** The OpenCode root sessions (no parent) of the folder created at or after `since`, oldest first. */
export async function findOpenCodeSessions(query: OpenCodeQuery): Promise<ToolSessionFacts[]> {
  const dbPath = query.dbPath ?? defaultOpenCodeDbPath();
  try {
    await stat(dbPath);
  } catch (error) {
    throw new LaunchError('tool-store-missing', `the OpenCode database ${dbPath} cannot be read (${getErrorMessage(error)})`, 'run opencode once and send a message (the database is created then), or print its location with `opencode db path`');
  }
  const { DatabaseSync } = await loadSqlite();
  let rows: unknown[];
  try {
    // Read-only, with a short busy timeout: the TUI keeps the database open (WAL); a lock that lasts is an error, not an empty answer.
    const db = new DatabaseSync(dbPath, { readOnly: true, timeout: 2000 });
    try {
      rows = db.prepare('SELECT id, directory, version, time_created FROM session WHERE parent_id IS NULL AND time_created >= ? ORDER BY time_created').all(query.since);
    } finally {
      db.close();
    }
  } catch (error) {
    throw new LaunchError(
      'tool-store-unreadable',
      `the OpenCode database ${dbPath} cannot be queried: ${getErrorMessage(error)} (agent-manager reads the table session: id, directory, version, time_created, parent_id)`,
      'if it says locked, close the other program that holds it and retry; if the table or a column is missing, OpenCode changed its schema (installed 1.19.6 is the one known): update agent-manager; the OpenCode terminal was left running, answer in it',
    );
  }
  const wanted = normalizeFolder(query.cwd, query.caseInsensitive);
  const found: ToolSessionFacts[] = [];
  for (const row of rows) {
    const record = asRecord(row) ?? {};
    const created = numberOf(record['time_created']);
    if (typeof record['id'] !== 'string' || typeof record['directory'] !== 'string' || typeof record['version'] !== 'string' || created === undefined) {
      throw new LaunchError('tool-store-unreadable', `a row of the session table of ${dbPath} has an unexpected shape`, 'OpenCode changed its schema (installed 1.19.6 is the one known): update agent-manager');
    }
    if (normalizeFolder(record['directory'], query.caseInsensitive) === wanted) {
      found.push({ tool: 'opencode', id: record['id'], cwd: record['directory'], startedAt: created, version: record['version'], source: dbPath });
    }
  }
  return found;
}

/**
 * The one session found for a launch: none is `undefined` (the caller waits and asks again), one is it, several are an error naming every one of them
 * (two launches in one folder): the link is never guessed.
 */
export function pickLinkedSession(found: readonly ToolSessionFacts[], tool: OtherTool, cwd: string): ToolSessionFacts | undefined {
  if (found.length <= 1) {
    return found[0];
  }
  throw new LaunchError(
    'ambiguous-tool-session',
    `${found.length} ${tool} sessions started in ${cwd} since the launch (${found.map((session) => session.id).join(', ')}): the one of this terminal cannot be told apart`,
    'launch one session at a time in a folder; the terminal was left running, answer in it and close the other one',
  );
}
