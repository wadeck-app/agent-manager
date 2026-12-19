import { getErrorMessage } from '@wadeck-app/agent-manager-core';
import type { DaemonStartOk } from '../commons/api.js';
import { fail, shaped } from './apiError.js';
import { DaemonStartError } from './daemonStart.js';
import type { DaemonStarter } from './daemonStart.js';
import type { RouteKit } from './routeKit.js';
import { ok } from './routeKit.js';
import { requireNoBody } from './userState.js';

/**
 * POST /daemon/start: starts the daemon (D78, T-35). Not PIN-gated (no input, starts the singleton the user owns), CSRF-guarded like every write.
 * Answers `{ ok: true, started, alreadyRunning, pid?, logFile? }`, or `{ ok: false, error }` with the log file and the manual command in the hint.
 */
export function registerDaemonStartRoute(kit: RouteKit, starter: DaemonStarter): void {
  kit.route(
    'POST',
    '/daemon/start',
    shaped(async (req) => {
      requireNoBody(req.body);
      try {
        const result = await starter.start();
        return ok(result.alreadyRunning ? ({ ok: true, started: false, alreadyRunning: true } satisfies DaemonStartOk) : ({ ok: true, started: true, alreadyRunning: false, ...(result.pid === undefined ? {} : { pid: result.pid }), logFile: result.logFile } satisfies DaemonStartOk));
      } catch (error) {
        if (error instanceof DaemonStartError) {
          return fail(error.status, error.code, getErrorMessage(error), error.hint);
        }
        throw error;
      }
    }),
    // Called by the page `$actions.startDaemon` (the shell fetcher): its errors are read from the top-level message.
    { shellErrors: true },
  );
}
