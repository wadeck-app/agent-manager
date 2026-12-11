import { getErrorMessage } from '@wadeck-app/agent-manager-core';
import { readInFlight, resolveProjectsDir, transcriptPath } from '@wadeck-app/agent-manager-core/transcript';
import type { BackgroundTasksOk } from '../commons/api.js';
import { fail, shaped } from './apiError.js';
import type { OwnedSource } from './daemon/ownedSource.js';
import { findSession } from './sessionLookup.js';
import { ok, type RouteKit } from './routeKit.js';

/** Said when the read stopped before the start of the transcript: a task older than what was read could not be checked. */
export const OLDER_TASKS_NOTE = 'Older tasks could not be checked: the transcript is too large to read back to its start, so a task started before the part read is not listed.';

const READ_HINT = 'Check the file and its permissions, then reload; report it when it persists.';

/**
 * GET /sessions/:sessionId/background-tasks (see BackgroundTasksOk): the background calls (Bash with run_in_background, Monitor) of the transcript that have
 * a result but no completion notice. NOT a state: no pid or state file exists, so the answer is "not seen finished", never "running". Read-only, reads the
 * transcript of a session of the registry (the path comes from the registry, never from the caller).
 */
export function registerBackgroundRoute(kit: RouteKit, owned: OwnedSource): void {
  kit.route(
    'GET',
    '/sessions/:sessionId/background-tasks',
    shaped(async (req) => {
      const found = await findSession(req.params?.['sessionId'], owned);
      if ('registryError' in found) {
        return fail(200, 'registry-unreadable', `The session registry cannot be read: ${found.registryError.message}`, found.registryError.hint);
      }
      const located = await transcriptPath(found.session.cwd, found.session.sessionId, resolveProjectsDir(process.env));
      if (!located.ok) {
        const { code, message, fix } = located.error;
        return code === 'not-found' ? fail(404, 'transcript-not-found', `This session has no transcript: ${message}`, fix) : fail(200, 'transcript-unreadable', message, fix);
      }
      try {
        const read = await readInFlight(located.path);
        if (!read.ok) {
          return fail(200, 'transcript-unreadable', `The transcript cannot be read: ${read.reason}`, READ_HINT);
        }
        const { backgroundOpen, reachedStart } = read.facts;
        const body: BackgroundTasksOk = {
          ok: true,
          tasks: backgroundOpen.map((call) => ({ id: call.id, name: call.name, summary: call.summary, ...(call.startedAt === undefined ? {} : { startedAt: call.startedAt }) })),
          reachedStart,
          note: reachedStart ? '' : OLDER_TASKS_NOTE,
        };
        return ok(body);
      } catch (error) {
        return fail(200, 'transcript-unreadable', `Reading the transcript failed: ${getErrorMessage(error)}`, READ_HINT);
      }
    }),
  );
}
