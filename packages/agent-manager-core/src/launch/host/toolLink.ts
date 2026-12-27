import { getErrorMessage } from '../../util/errors.js';
import { LaunchError } from '../errors.js';
import { toolName } from '../tools/toolArgs.js';
import type { OtherTool } from '../tools/toolArgs.js';
import { findCodexSessions, findOpenCodeSessions, normalizeFolder, pickLinkedSession as pickLinked } from '../tools/toolSessionStores.js';
import type { StoreQuery, ToolSessionFacts } from '../tools/toolSessionStores.js';
import type { OwnedSessionRecord, ToolLinkError } from './types.js';

/*
 * The lazy link of a terminal of another tool to the session that tool wrote (#189, D59, T-29 c and d). OpenCode and Codex write their session only when the
 * first message exists (measured), so a terminal is recorded without a session id and linked by a later poll: exactly one session of the tool, in the folder
 * of the terminal, created after its launch, and not already linked to another terminal. Nothing is ever guessed:
 *  - two candidates, or one candidate that another unlinked terminal of the same tool and folder could equally own: `ambiguous-tool-session` (kept until the
 *    entry is forgotten: the terminal itself is left alone);
 *  - a store that cannot be read: its error, retried at the next poll.
 */

/** Reads the sessions of one tool created since `query.since` in `query.cwd`. A missing, locked or unknown store throws a LaunchError naming it. */
export type ToolFinder = (tool: OtherTool, query: StoreQuery) => Promise<ToolSessionFacts[]>;

export const defaultToolFinder: ToolFinder = (tool, query) => (tool === 'codex' ? findCodexSessions(query) : findOpenCodeSessions(query));

export const AMBIGUOUS_CODE = 'ambiguous-tool-session';

export type LinkOutcome =
  | { kind: 'linked'; id: string; toolSessionId: string; version: string }
  /** The link failed: `sticky` (ambiguous) is not tried again, the other (a store problem) is. */
  | { kind: 'error'; id: string; error: ToolLinkError; sticky: boolean }
  /** Nothing to link yet; a store error of an earlier attempt is cleared. */
  | { kind: 'waiting'; id: string };

/** A record the poll must look at: another tool, live, not linked, not given up as ambiguous. */
export function needsLink(record: OwnedSessionRecord): boolean {
  return record.tool !== undefined && record.status === 'live' && record.toolSessionId === undefined && record.toolLinkError?.code !== AMBIGUOUS_CODE;
}

function errorOf(code: string, reason: string, fix: string, at: number): ToolLinkError {
  return { code, reason, fix, at };
}

/**
 * The outcome for each record of `pending` (the ones that need a link). `all` is every record of the host: the sessions already linked to a terminal are not
 * candidates, and an unlinked terminal of the same tool and folder that was launched before a candidate appeared could own it as well.
 */
export async function resolveToolLinks(pending: readonly OwnedSessionRecord[], all: readonly OwnedSessionRecord[], find: ToolFinder, caseInsensitive: boolean, now: number): Promise<LinkOutcome[]> {
  const claimed = new Set(all.flatMap((record) => (record.tool !== undefined && record.toolSessionId !== undefined ? [`${record.tool}:${record.toolSessionId}`] : [])));
  const outcomes: LinkOutcome[] = [];
  for (const record of pending) {
    const { tool } = record;
    if (tool === undefined) {
      continue;
    }
    const folder = normalizeFolder(record.cwd, caseInsensitive);
    let found: ToolSessionFacts[];
    try {
      found = await find(tool, { cwd: record.cwd, since: record.startedAt, caseInsensitive });
    } catch (error) {
      const known = error instanceof LaunchError;
      outcomes.push({
        kind: 'error',
        id: record.id,
        sticky: false,
        error: errorOf(known ? error.code : 'tool-store-failed', known ? error.reason : `the ${toolName(tool)} session store could not be read (${getErrorMessage(error)})`, known ? error.fix : `check that ${toolName(tool)} can run for this user and that its session folder or database is readable; the next poll tries again`, now),
      });
      continue;
    }
    const candidates = found.filter((session) => !claimed.has(`${tool}:${session.id}`));
    // Another unlinked terminal of this tool and folder, launched before the candidate was written, may be the owner of it.
    const rivals = (session: ToolSessionFacts): OwnedSessionRecord[] => all.filter((other) => other.id !== record.id && other.tool === tool && other.status === 'live' && other.toolSessionId === undefined && other.startedAt <= session.startedAt && normalizeFolder(other.cwd, caseInsensitive) === folder);
    const contested = candidates.filter((session) => rivals(session).length > 0);
    if (contested.length > 0) {
      const names = [...new Set(contested.flatMap((session) => rivals(session).map((other) => other.hcAddress ?? other.name ?? other.id)))];
      outcomes.push({
        kind: 'error',
        id: record.id,
        sticky: true,
        error: errorOf(
          AMBIGUOUS_CODE,
          `a ${toolName(tool)} session started in ${record.cwd} (${contested.map((session) => session.id).join(', ')}) but ${names.length === 1 ? 'another terminal' : 'other terminals'} of ${toolName(tool)} (${names.join(', ')}) in the same folder could own it as well: the one of this terminal cannot be told apart`,
          'launch one session at a time in a folder; the terminals were left running, answer in them and close the one you do not need',
          now,
        ),
      });
      continue;
    }
    try {
      const picked = pickLinked(candidates, tool, record.cwd);
      outcomes.push(picked === undefined ? { kind: 'waiting', id: record.id } : { kind: 'linked', id: record.id, toolSessionId: picked.id, version: picked.version });
      if (picked !== undefined) {
        claimed.add(`${tool}:${picked.id}`);
      }
    } catch (error) {
      if (!(error instanceof LaunchError)) {
        throw error;
      }
      outcomes.push({ kind: 'error', id: record.id, sticky: error.code === AMBIGUOUS_CODE, error: errorOf(error.code, error.reason, error.fix, now) });
    }
  }
  return outcomes;
}
