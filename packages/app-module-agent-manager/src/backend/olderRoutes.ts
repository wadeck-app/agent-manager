import { open, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { getErrorMessage, resolveSessionsDir } from '@wadeck-app/agent-manager-core';
import {
  OLDER_HEAD_BYTES,
  OLDER_TAIL_BYTES,
  PROJECTS_DIR_ENV,
  resolveProjectsDir,
  summarizeOlder,
  type OlderSummary,
} from '@wadeck-app/agent-manager-core/transcript';
import type { ApiError, OlderBlockedReason, OlderSession, OlderSessionsOk } from '../commons/api.js';
import { fail, shaped } from './apiError.js';
import type { OwnedSource } from './daemon/ownedSource.js';
import { mapLimit } from './mapLimit.js';
import { readRegistry } from './registryRead.js';
import { ok, queryValue, type RouteKit } from './routeKit.js';

const DEFAULT_DAYS = 14;
const MIN_DAYS = 1;
const MAX_DAYS = 30;
const DAY_MS = 86_400_000;
/** Rows sent; the rest is `truncated`. */
export const OLDER_MAX_ROWS = 200;
/** Transcripts read at the same time. */
const READ_CONCURRENCY = 8;
/** Summaries remembered; beyond it the cache restarts (it only saves reads). */
const MAX_CACHED = 1000;
const SESSION_ID = /^[A-Za-z0-9_-]{1,128}$/;

interface Candidate {
  sessionId: string;
  path: string;
  mtimeMs: number;
  size: number;
}

type Read = { ok: true; summary: OlderSummary } | { ok: false };

const cache = new Map<string, { mtimeMs: number; size: number; read: Read }>();

/** Empties the summary cache (tests). */
export function clearOlderCache(): void {
  cache.clear();
}

function daysOf(raw: string | undefined): number {
  const asked = raw === undefined ? DEFAULT_DAYS : Number(raw);
  return Number.isFinite(asked) ? Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.floor(asked))) : DEFAULT_DAYS;
}

/** The head and the tail of a transcript, read once each (never the whole file). */
async function summarize(path: string, size: number): Promise<OlderSummary> {
  const handle = await open(path, 'r');
  try {
    const headLength = Math.min(size, OLDER_HEAD_BYTES);
    const head = Buffer.alloc(headLength);
    await handle.read(head, 0, headLength, 0);
    const whole = size <= OLDER_HEAD_BYTES;
    const tailStart = Math.max(0, size - OLDER_TAIL_BYTES);
    const tail = Buffer.alloc(whole ? 0 : size - tailStart);
    if (!whole) {
      await handle.read(tail, 0, tail.length, tailStart);
    }
    return summarizeOlder({ head: head.toString('utf8'), tail: tail.toString('utf8'), headIsWholeFile: whole, tailStartsFile: tailStart === 0 });
  } finally {
    await handle.close().catch(() => undefined);
  }
}

async function readOf(candidate: Candidate): Promise<Read> {
  const cached = cache.get(candidate.path);
  if (cached !== undefined && cached.mtimeMs === candidate.mtimeMs && cached.size === candidate.size) {
    return cached.read;
  }
  let read: Read;
  try {
    read = { ok: true, summary: await summarize(candidate.path, candidate.size) };
  } catch {
    // Reported on the row (`unreadable`), not cached: the next call tries again.
    return { ok: false };
  }
  if (cache.size >= MAX_CACHED) {
    cache.clear();
  }
  cache.set(candidate.path, { mtimeMs: candidate.mtimeMs, size: candidate.size, read });
  return read;
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

const projectOf = (cwd: string): string => cwd.split(/[\\/]/).filter((part) => part !== '').pop() ?? '';

async function rowOf(candidate: Candidate): Promise<OlderSession> {
  const read = await readOf(candidate);
  const summary = read.ok ? read.summary : { cwd: '', title: '', firstMessage: '', model: '' };
  const cwdExists = summary.cwd !== '' && (await isDirectory(summary.cwd));
  const blockedReason: OlderBlockedReason | undefined = !read.ok ? 'unreadable' : summary.cwd === '' ? 'no-cwd' : !cwdExists ? 'cwd-missing' : undefined;
  return {
    sessionId: candidate.sessionId,
    cwd: summary.cwd,
    project: projectOf(summary.cwd),
    title: summary.title,
    firstMessage: summary.firstMessage,
    lastActivityAt: new Date(candidate.mtimeMs).toISOString(),
    sizeBytes: candidate.size,
    model: summary.model,
    cwdExists,
    resumable: blockedReason === undefined,
    ...(blockedReason === undefined ? {} : { blockedReason }),
  };
}

/** The transcripts directly inside the project folders (`<projects>/<folder>/<id>.jsonl`, never `subagents/`) modified inside the window, newest id kept. */
async function candidatesOf(projects: string, since: number): Promise<{ list: Candidate[]; unreadableFolders: number }> {
  const folders = (await readdir(projects, { withFileTypes: true })).filter((entry) => entry.isDirectory());
  let unreadableFolders = 0;
  const newest = new Map<string, Candidate>();
  const perFolder = await mapLimit(folders, READ_CONCURRENCY, async (folder) => {
    const found: Candidate[] = [];
    let names: import('node:fs').Dirent[];
    try {
      names = await readdir(join(projects, folder.name), { withFileTypes: true });
    } catch {
      unreadableFolders += 1;
      return found;
    }
    for (const name of names) {
      const id = name.name.slice(0, -'.jsonl'.length);
      if (!name.isFile() || !name.name.endsWith('.jsonl') || !SESSION_ID.test(id)) {
        continue;
      }
      const path = join(projects, folder.name, name.name);
      try {
        const info = await stat(path);
        if (info.mtimeMs >= since) {
          found.push({ sessionId: id, path, mtimeMs: info.mtimeMs, size: info.size });
        }
      } catch {
        // gone between the listing and the stat: a session being cleaned up, nothing to say
      }
    }
    return found;
  });
  for (const candidate of perFolder.flat()) {
    const key = candidate.sessionId.toLowerCase();
    const previous = newest.get(key);
    if (previous === undefined || candidate.mtimeMs > previous.mtimeMs) {
      newest.set(key, candidate);
    }
  }
  return { list: [...newest.values()].sort((a, b) => b.mtimeMs - a.mtimeMs), unreadableFolders };
}

/**
 * GET /sessions/older?days=14 (days clamped to 1..30): past sessions that can be resumed, from the transcripts of the Claude Code projects folder. One row
 * per session id (the newest file), newest first, at most 200 (`total` and `truncated` say the rest). Sessions alive in the registry and sessions the
 * daemon owns are not listed; when the registry or the daemon cannot be read the rows are kept and `registryProblem` / `ownedUnknown` say so.
 * Read-only, not PIN-protected (commons/routeClasses.ts, T-38): title, first message, model, size and the working folder, shortened, never the log.
 */
export function registerOlderRoutes(kit: RouteKit, owned: OwnedSource): void {
  kit.route(
    'GET',
    '/sessions/older',
    shaped(async (req) => {
      const days = daysOf(queryValue(req.query, 'days'));
      const projects = resolveProjectsDir(process.env);
      const since = Date.now() - days * DAY_MS;
      let found: Awaited<ReturnType<typeof candidatesOf>>;
      try {
        found = await candidatesOf(projects, since);
      } catch (error) {
        return fail(404, 'projects-dir-missing', `The Claude Code projects folder cannot be read (${(error as NodeJS.ErrnoException).code ?? getErrorMessage(error)}): ${projects}`, `Check that Claude Code has run on this machine, or set ${PROJECTS_DIR_ENV} to the folder that holds the project folders.`);
      }
      const registry = await readRegistry(resolveSessionsDir(process.env), { now: Date.now() });
      const registryProblem: ApiError | null = registry.ok ? null : { ...registry.error };
      const ownedList = await owned.list();
      const hidden = new Set<string>();
      if (registry.ok) {
        for (const session of registry.sessions) {
          if (session.alive) {
            hidden.add(session.sessionId.toLowerCase());
          }
        }
      }
      if (ownedList.ok) {
        for (const view of ownedList.sessions) {
          hidden.add(view.id.toLowerCase());
        }
      }
      const kept = found.list.filter((candidate) => !hidden.has(candidate.sessionId.toLowerCase()));
      const rows = await mapLimit(kept.slice(0, OLDER_MAX_ROWS), READ_CONCURRENCY, rowOf);
      const body: OlderSessionsOk = {
        ok: true,
        days,
        rows,
        total: kept.length,
        truncated: kept.length > OLDER_MAX_ROWS,
        ownedUnknown: !ownedList.ok,
        ownedError: ownedList.ok ? null : ownedList.error,
        registryProblem,
        unreadableFolders: found.unreadableFolders,
      };
      return ok(body);
    }),
    { shellErrors: true },
  );
}
