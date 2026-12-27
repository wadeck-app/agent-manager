import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { RESTART_ADVICE, daemonStaleness } from '@wadeck-app/agent-manager-core';
import { getErrorMessage } from '../shared/errors.js';

/*
 * The daemon restarts itself after an update when it is safe (decision D65, reverses the "report only" of D62).
 * Every CHECK_INTERVAL_MS it reads the installed version from disk (no network) and compares it with its own through daemonStaleness (dev builds never restart).
 * Stale and no Web (stream-json) session live and no start or switch in flight: it spawns the replacement FIRST (a detached hidden `agent-manager start`
 * that waits for this process to end, then goes through the kit's startup lock and takeover), checks the replacement did not end at once, then runs its own
 * graceful stop (children closed, state and audit written). Spawn failure or a replacement that ends at once: this daemon keeps running and says so.
 * At most one attempt per installed version per process, and at most LOOP_GUARD_MAX restarts in LOOP_GUARD_WINDOW_MS across processes (self-restart.json).
 */

export const CHECK_INTERVAL_MS = 60_000;
export const LOOP_GUARD_MAX = 3;
export const LOOP_GUARD_WINDOW_MS = 30 * 60_000;
export const SPAWN_GRACE_MS = 1500;
export const RESTART_HISTORY_FILE = 'self-restart.json';

/** One restart this watcher started: when, from which version, to which. */
export interface RestartAttempt {
  at: number;
  from: string;
  to: string;
}

export interface RestartHistory {
  /** Throws (with the reason) when the history cannot be read: the loop guard cannot work, so nothing is restarted. */
  read(): RestartAttempt[];
  record(attempt: RestartAttempt): void;
}

export interface SelfRestartState {
  enabled: boolean;
  /** A restart is due and waits (for the live Web sessions or a start in flight). */
  pending: boolean;
  /** Live Web sessions the restart waits for. */
  waitingFor: number;
  /** Starts or switches in flight the restart waits for. */
  starting: number;
  /** Why no restart happens although the daemon is older than the installed build (null: nothing wrong). Carries the fix. */
  failure: string | null;
}

export interface ReplacementChild {
  pid: number | undefined;
  /** Resolves when the replacement process ends (never rejects). */
  exited: Promise<{ code: number | null; signal: string | null }>;
}

export interface SelfUpdateOptions {
  enabled: boolean;
  /** The version this daemon runs. */
  daemonVersion: string;
  /** The installed version, read from disk. Throws with the reason. */
  readInstalledVersion: () => string;
  blockers: () => { liveWeb: number; inFlight: number };
  /** Starts the replacement (detached, hidden). Throws when it cannot be started. */
  spawnReplacement: () => ReplacementChild;
  /** The graceful stop of this daemon (children closed, state written). */
  stopSelf: () => Promise<void>;
  history: RestartHistory;
  now: () => number;
  log: (text: string) => void;
  /** Runs `fn` every `ms`; returns the function that cancels it. Default: an unref'ed setInterval. */
  schedule?: (fn: () => void, ms: number) => () => void;
  /** How long the replacement is watched for an early end before this daemon stops (default SPAWN_GRACE_MS). */
  spawnGraceMs?: number;
}

export interface SelfUpdate {
  start(): void;
  stop(): void;
  /** One check now (the timer calls it; tests too). Never overlaps itself. */
  checkNow(): Promise<void>;
  state(): SelfRestartState;
}

const MANUAL = `restart it by hand: ${RESTART_ADVICE}`;

function defaultSchedule(fn: () => void, ms: number): () => void {
  const timer = setInterval(fn, ms);
  timer.unref();
  return () => clearInterval(timer);
}

export function createSelfUpdate(options: SelfUpdateOptions): SelfUpdate {
  const schedule = options.schedule ?? defaultSchedule;
  let cancel: (() => void) | undefined;
  let state: SelfRestartState = { enabled: options.enabled, pending: false, waitingFor: 0, starting: 0, failure: null };
  let running: Promise<void> | undefined;
  // The versions an attempt was already made for: never a second one (a loop restarts, finds the same problem, restarts again).
  const attempted = new Set<string>();
  let lastDecision = '';

  // One log line per CHANGE of decision, so a check every 60 s does not fill the log.
  const decide = (text: string): void => {
    if (text !== lastDecision) {
      lastDecision = text;
      options.log(`self-restart: ${text}`);
    }
  };
  const fail = (text: string, loud = true): void => {
    state = { ...state, pending: false, waitingFor: 0, starting: 0, failure: text };
    decide(`${loud ? 'error: ' : ''}${text}`);
  };

  async function check(): Promise<void> {
    if (!options.enabled) {
      decide('off (daemonSelfRestart: false in config.yml): this daemon only reports that it is older than the installed build');
      return;
    }
    let installed: string;
    try {
      installed = options.readInstalledVersion();
    } catch (error) {
      fail(`the installed version cannot be read (${getErrorMessage(error)}), so it is not known whether this daemon is outdated; ${MANUAL} if you updated agent-manager`);
      return;
    }
    const staleness = daemonStaleness(options.daemonVersion, installed);
    if (!staleness.stale) {
      state = { ...state, pending: false, waitingFor: 0, starting: 0, failure: null };
      decide(`checked: up to date (daemon ${options.daemonVersion}, installed ${installed})`);
      return;
    }
    if (attempted.has(installed)) {
      // The failure of the first attempt stays in the state; nothing is tried again for this version.
      decide(`stale (daemon ${options.daemonVersion}, installed ${installed}) but an attempt was already made: no second attempt for ${installed}. ${state.failure ?? MANUAL}`);
      return;
    }
    const { liveWeb, inFlight } = options.blockers();
    if (liveWeb > 0 || inFlight > 0) {
      state = { ...state, pending: true, waitingFor: liveWeb, starting: inFlight, failure: null };
      decide(`stale (daemon ${options.daemonVersion}, installed ${installed}): waiting for ${liveWeb} live Web session(s)${inFlight > 0 ? ` and ${inFlight} start or switch in progress` : ''} to end before restarting`);
      return;
    }
    let attempts: RestartAttempt[];
    try {
      attempts = options.history.read();
    } catch (error) {
      fail(`stale (daemon ${options.daemonVersion}, installed ${installed}) but the restart history cannot be read (${getErrorMessage(error)}), so the loop guard cannot work and no restart is made. Fix: repair or delete ${RESTART_HISTORY_FILE} in the config folder, or ${MANUAL}`);
      return;
    }
    const recent = attempts.filter((attempt) => options.now() - attempt.at < LOOP_GUARD_WINDOW_MS);
    if (recent.length >= LOOP_GUARD_MAX) {
      fail(`stale (daemon ${options.daemonVersion}, installed ${installed}) but ${recent.length} restarts in the last ${LOOP_GUARD_WINDOW_MS / 60_000} minutes (${RESTART_HISTORY_FILE}) stopped the attempts: something restarts the daemon in a loop. Fix: look at the daemon log, then ${MANUAL}`);
      return;
    }
    attempted.add(installed);
    options.history.record({ at: options.now(), from: options.daemonVersion, to: installed });
    state = { ...state, pending: false, waitingFor: 0, starting: 0, failure: null };
    decide(`stale (daemon ${options.daemonVersion}, installed ${installed}): restarting now, no Web session is live`);
    let child: ReplacementChild;
    try {
      child = options.spawnReplacement();
    } catch (error) {
      fail(`the replacement daemon could not be started (${getErrorMessage(error)}); this daemon keeps running ${options.daemonVersion}. Fix: ${MANUAL}`);
      return;
    }
    const ended = await Promise.race([child.exited, new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), options.spawnGraceMs ?? SPAWN_GRACE_MS))]);
    if (ended !== undefined) {
      fail(`the replacement (pid ${child.pid ?? 'unknown'}) exited at once (exit code ${String(ended.code)}${ended.signal === null ? '' : `, ${ended.signal}`}); this daemon keeps running ${options.daemonVersion}. Fix: read the daemon log, then ${MANUAL}`);
      return;
    }
    decide(`replacement started (pid ${child.pid ?? 'unknown'}); stopping this daemon (${options.daemonVersion}) gracefully, the replacement takes over`);
    try {
      await options.stopSelf();
    } catch (error) {
      fail(`the graceful stop failed (${getErrorMessage(error)}); the replacement (pid ${child.pid ?? 'unknown'}) takes over this daemon through the startup lock. Fix: ${MANUAL}`);
    }
  }

  const checkNow = (): Promise<void> => {
    running ??= check().finally(() => {
      running = undefined;
    });
    return running;
  };
  const report = (error: unknown): void => options.log(`self-restart: error: the check failed (${getErrorMessage(error)})`);

  return {
    start() {
      if (!options.enabled) {
        decide('off (daemonSelfRestart: false in config.yml): this daemon only reports that it is older than the installed build');
        return;
      }
      cancel ??= schedule(() => void checkNow().catch(report), CHECK_INTERVAL_MS);
    },
    stop() {
      cancel?.();
      cancel = undefined;
    },
    checkNow,
    state: () => ({ ...state }),
  };
}

/** The restart history in `<config folder>/self-restart.json` ({"attempts": [...]}): written atomically; a corrupt file throws on read (never read as empty). */
export function fileRestartHistory(configDir: string): RestartHistory {
  const file = join(configDir, RESTART_HISTORY_FILE);
  const read = (): RestartAttempt[] => {
    let text: string;
    try {
      text = readFileSync(file, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return [];
      }
      throw new Error(`cannot read ${file}: ${getErrorMessage(error)}`);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      throw new Error(`${file} is not valid JSON (${getErrorMessage(error)})`);
    }
    const attempts = (parsed as { attempts?: unknown } | null)?.attempts;
    if (!Array.isArray(attempts) || !attempts.every((item) => typeof item === 'object' && item !== null && typeof (item as RestartAttempt).at === 'number')) {
      throw new Error(`${file} has no valid "attempts" list`);
    }
    return attempts as RestartAttempt[];
  };
  return {
    read,
    record(attempt) {
      // Keep the file small: only the entries that can still matter to the guard.
      const kept = read().filter((item) => attempt.at - item.at < LOOP_GUARD_WINDOW_MS);
      mkdirSync(dirname(file), { recursive: true });
      const temp = `${file}.${process.pid}.tmp`;
      writeFileSync(temp, `${JSON.stringify({ attempts: [...kept, attempt] }, null, 2)}\n`);
      renameSync(temp, file);
    },
  };
}
