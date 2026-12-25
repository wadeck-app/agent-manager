import type { ScenarioHandler } from '@wadeck-app/app-core-sdk/scenarios';
import type { ApiError, OlderSession, OlderSessionsOk } from '../commons/api.js';

/*
 * Mock backend of "Resume a past session" (AGENT-18): GET /sessions/older. Every state of the dialog that the real folder cannot hold on demand (a read that never
 * ends, a failure, 200 rows, a folder that is gone, a daemon that is down, an unreadable registry) is held by a mock route. Nothing is read from the disk.
 */

const BASE = '/api/modules/agent-manager';
const HOUR = 3_600_000;
/** A read that is held: the dialog stays on its loading state. */
const HELD_MS = 60 * 60_000;

export type OlderVariant = 'loading' | 'error' | 'projects-missing' | 'empty' | 'long' | 'cwd-missing' | 'daemon-down' | 'truncated' | 'registry-unreadable' | 'normal';

/** The page's own daemon-down answer (GET /sessions `ownedError`), also what the older route says when it cannot ask the daemon. */
export const OLDER_DAEMON_DOWN: ApiError = { code: 'daemon-not-running', message: 'The agent-manager daemon is not running', hint: 'Start it with the button.' };

const idOf = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const TITLES = ['Fix the billing rounding', 'Migrate the users table', 'Review the release notes', 'Add retries to the uploader', '', 'Investigate the flaky login test', 'mcp__github-ci__ci_status mcp__github-ci__get_workflow_run mcp__github-ci__get_job_logs and the whole CI failure of the nightly build on the release branch'];
const FIRST = ['Please look at the invoice rounding', 'We need to move the users table to the new schema', 'Read the draft of the release notes and list what is missing', 'The uploader gives up after one failure', '', 'The login test fails one run in five', 'Check why the nightly build failed'];
const PROJECTS = ['shop', 'api', 'docs', 'billing'];
const MODELS = ['claude-sonnet-4', 'claude-opus-4', 'claude-haiku-4', ''];

function sessionOf(n: number, over: Partial<OlderSession> = {}): OlderSession {
  const project = PROJECTS[n % PROJECTS.length] ?? 'shop';
  return {
    sessionId: idOf(n),
    cwd: `/work/${project}`,
    project,
    title: TITLES[n % TITLES.length] ?? '',
    firstMessage: FIRST[n % FIRST.length] ?? '',
    lastActivityAt: new Date(Date.now() - (n + 1) * 5 * HOUR).toISOString(),
    sizeBytes: 4096 * (n + 1),
    model: MODELS[n % MODELS.length] ?? '',
    cwdExists: true,
    resumable: true,
    ...over,
  };
}

const manyOf = (count: number): OlderSession[] => Array.from({ length: count }, (_, n) => sessionOf(n));

/** The body as the route writes it for a window (`days` is what the page asked). */
function bodyOf(days: number, rows: OlderSession[], over: Partial<OlderSessionsOk> = {}): OlderSessionsOk {
  return { ok: true, days, rows, total: rows.length, truncated: false, ownedUnknown: false, ownedError: null, registryProblem: null, unreadableFolders: 0, ...over };
}

function refusal(status: number, code: string, message: string, hint: string): { status: number; body: unknown } {
  return { status, body: { ok: false, error: { code, message, hint }, message: `${message}. ${hint}` } };
}

function rowsOf(variant: OlderVariant): { rows: OlderSession[]; over: Partial<OlderSessionsOk> } {
  switch (variant) {
    case 'empty':
      return { rows: [], over: {} };
    case 'long':
      return { rows: manyOf(200), over: {} };
    case 'truncated':
      return { rows: manyOf(200), over: { total: 340, truncated: true } };
    case 'cwd-missing':
      return {
        rows: [
          sessionOf(0, { cwd: '/work/old-project', project: 'old-project', cwdExists: false, resumable: false, blockedReason: 'cwd-missing' }),
          sessionOf(1, { cwd: '', project: '', cwdExists: false, resumable: false, blockedReason: 'no-cwd' }),
          sessionOf(2, { resumable: false, blockedReason: 'unreadable', title: '', firstMessage: '', model: '', cwd: '', project: '', cwdExists: false }),
          sessionOf(3),
        ],
        over: {},
      };
    case 'daemon-down':
      return { rows: manyOf(4), over: { ownedUnknown: true, ownedError: OLDER_DAEMON_DOWN } };
    case 'registry-unreadable':
      return {
        rows: manyOf(4),
        over: { registryProblem: { code: 'registry-unreadable', message: 'The Claude Code session registry cannot be read (EACCES)', hint: 'Check the permissions of ~/.claude/sessions.' }, unreadableFolders: 2 },
      };
    case 'normal':
      return { rows: manyOf(5), over: {} };
    case 'loading':
    case 'error':
    case 'projects-missing':
      throw new Error(`olderData: the state '${variant}' answers no rows (see olderHandlers)`);
  }
}

/** The routes of one state: GET /sessions/older answers by variant, and by the `days` the dialog asks (the rows are the same for every window). */
export function olderHandlers(variant: OlderVariant): Record<string, ScenarioHandler> {
  return {
    [`GET ${BASE}/sessions/older`]: ({ query }) => {
      const days = Number(query.get('days') ?? '14');
      switch (variant) {
        case 'loading':
          return { delayMs: HELD_MS, body: bodyOf(days, []) };
        case 'error':
          return { delayMs: 400, ...refusal(500, 'internal-error', 'The list of past sessions failed unexpectedly', 'Retry; if it repeats, read the agent-manager log') };
        case 'projects-missing':
          return refusal(404, 'projects-dir-missing', 'The Claude Code projects folder cannot be read (ENOENT): C:/Users/you/.claude/projects', 'Check that Claude Code has run on this machine, or set AGENT_MANAGER_PROJECTS_DIR to the folder that holds the project folders');
        default: {
          const { rows, over } = rowsOf(variant);
          return { body: bodyOf(days, rows, over) };
        }
      }
    },
  };
}
