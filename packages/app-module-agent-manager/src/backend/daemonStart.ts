import { closeSync, mkdirSync, openSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { CliBundleError, defaultConfigDir, getErrorMessage, readCliBundle } from '@wadeck-app/agent-manager-core';
import type { CliBundleRecord } from '@wadeck-app/agent-manager-core';
import { DaemonError, START_COMMAND } from './daemon/daemonApi.js';
import type { DaemonApi } from './daemon/daemonApi.js';

/*
 * POST /daemon/start (D78, threat-model T-35): starts the daemon from the module, hidden and detached, like `agent-manager start --detach`. The command line is
 * `<node> <bundle> start`, both read from <config dir>/cli-bundle.json (written by the CLI, validated by readCliBundle: an absolute agent-manager.cjs that
 * exists). Nothing comes from the request: no path, no argument.
 */

/** What the spawn gives back: the pid, and the end of the child (a daemon that fails to start exits). */
export interface StartedChild {
  pid: number | undefined;
  exited: Promise<{ code: number | null; signal: string | null }>;
}

export interface SpawnRequest {
  node: string;
  args: string[];
  env: NodeJS.ProcessEnv;
  logFile: string;
}

export type SpawnDaemon = (request: SpawnRequest) => StartedChild;

/** The real spawn: hidden window, detached, output appended to the log file, no handle kept (same options as the CLI's spawnDetachedProcess). */
export const spawnDaemonProcess: SpawnDaemon = ({ node, args, env, logFile }) => {
  mkdirSync(join(logFile, '..'), { recursive: true });
  const log = openSync(logFile, 'a');
  let child: ReturnType<typeof spawn>;
  try {
    child = spawn(node, args, { detached: true, stdio: ['ignore', log, log], windowsHide: true, env, shell: false });
  } finally {
    // The child has its own copy of the descriptor.
    closeSync(log);
  }
  child.unref();
  const exited = new Promise<{ code: number | null; signal: string | null }>((resolve) => {
    child.once('exit', (code, signal) => resolve({ code, signal }));
    child.once('error', (error) => resolve({ code: null, signal: `spawn-error: ${getErrorMessage(error)}` }));
  });
  return { pid: child.pid, exited };
};

export interface DaemonStarterOptions {
  daemon: DaemonApi;
  configDir?: () => string;
  readBundle?: (configDir: string) => Promise<CliBundleRecord>;
  spawnDaemon?: SpawnDaemon;
  /** How long to wait for the daemon to answer. Default 10 s. */
  waitMs?: number;
  /** Delay between two looks. Default 250 ms. */
  pollMs?: number;
  now?: () => Date;
}

export type DaemonStartResult = { alreadyRunning: true } | { alreadyRunning: false; pid: number | undefined; logFile: string };

/** A start that did not happen: `code` is machine readable, `message` says what, `hint` what to do. */
export class DaemonStartError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly hint: string,
  ) {
    super(message);
    this.name = 'DaemonStartError';
  }
}

// violations-suppress: app-module/no-raw-timers one timer of at most pollMs, it ends with the promise: nothing outlives the call
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export interface DaemonStarter {
  /** One start at a time: a call made while one is in flight gets that one's result. */
  start(): Promise<DaemonStartResult>;
}

export function createDaemonStarter(options: DaemonStarterOptions): DaemonStarter {
  const configDirOf = options.configDir ?? ((): string => defaultConfigDir(process.env));
  const readBundle = options.readBundle ?? readCliBundle;
  const spawnDaemon = options.spawnDaemon ?? spawnDaemonProcess;
  const waitMs = options.waitMs ?? 10_000;
  const pollMs = options.pollMs ?? 250;
  const now = options.now ?? ((): Date => new Date());
  let inFlight: Promise<DaemonStartResult> | undefined;

  async function isRunning(): Promise<boolean> {
    try {
      await options.daemon.status();
      return true;
    } catch (error) {
      // Not running, or something that answers wrongly: either way no usable daemon (the CLI `start` replaces a dead or stuck one itself).
      if (error instanceof DaemonError) {
        return false;
      }
      throw error;
    }
  }

  async function run(): Promise<DaemonStartResult> {
    if (await isRunning()) {
      return { alreadyRunning: true };
    }
    const configDir = configDirOf();
    let bundle: CliBundleRecord;
    try {
      bundle = await readBundle(configDir);
    } catch (error) {
      if (error instanceof CliBundleError) {
        throw new DaemonStartError(409, error.code, getErrorMessage(error), `${error.fix}. Or start it by hand: ${START_COMMAND}`);
      }
      throw error;
    }
    const logFile = join(configDir, 'logs', `daemon-${now().toISOString().slice(0, 10)}.log`);
    const manual = `read ${logFile}, or run in a terminal: ${START_COMMAND}`;
    let child: StartedChild;
    try {
      // The bundle path is also what the daemon uses to restart itself: set explicitly, never inherited from another CLI's launcher.
      child = spawnDaemon({ node: bundle.node, args: [bundle.bundle, 'start'], env: { ...process.env, LAUNCHER_BUNDLE_OVERRIDE: bundle.bundle }, logFile });
    } catch (error) {
      throw new DaemonStartError(502, 'daemon-start-failed', `the daemon process could not be started (${getErrorMessage(error)})`, manual);
    }
    let ended: { code: number | null; signal: string | null } | undefined;
    void child.exited.then((result) => {
      ended = result;
    });
    const deadline = Date.now() + waitMs;
    for (;;) {
      if (await isRunning()) {
        return { alreadyRunning: false, pid: child.pid, logFile };
      }
      if (ended !== undefined) {
        const how = ended.signal === null ? `exit code ${String(ended.code)}` : `${ended.signal}${ended.code === null ? '' : `, exit code ${String(ended.code)}`}`;
        throw new DaemonStartError(502, 'daemon-start-failed', `the daemon exited while starting (${how})`, manual);
      }
      if (Date.now() >= deadline) {
        throw new DaemonStartError(502, 'daemon-start-timeout', `the daemon did not answer ${Math.round(waitMs / 1000)} s after it was started (pid ${child.pid ?? 'unknown'})`, `${manual}. If its process is stuck, end it, then retry`);
      }
      await sleep(pollMs);
    }
  }

  return {
    start() {
      inFlight ??= run().finally(() => {
        inFlight = undefined;
      });
      return inFlight;
    },
  };
}
