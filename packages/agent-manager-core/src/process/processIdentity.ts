import { execFile } from 'node:child_process';
import { getErrorMessage } from '../util/errors.js';
import { isPidAlive } from './pidAlive.js';
import type { Session } from '../registry/session.js';

/*
 * Proof that the pid of a registry file is still the process that wrote it (decision 30, `procStart`; research/proc-start.md).
 * Measured on Windows: the registry `procStart` is the FILETIME of the process creation, equal to Get-Process(...).StartTime.ToFileTimeUtc() (7 of 7 live
 * sessions, difference 0; the 8th pid was Docker Desktop: a reused pid). On macOS and Linux the format of `procStart` was NOT measured: the answer is
 * `unknown` there, never `alive` by guess.
 */

/** What the OS says about one pid. `unknown` is a failed question (the reason says why), never a guess. */
export type ProcessFacts =
  | { state: 'found'; pid: number; name: string; /** FILETIME (100 ns since 1601, UTC) as decimal text. */ startFileTime: string }
  | { state: 'absent'; pid: number }
  | { state: 'unknown'; pid: number; reason: string };

export interface InspectOptions {
  /** Skip the short cache: a kill re-proves the identity right before it acts. */
  fresh?: boolean;
}

export interface ProcessInspector {
  inspect(pids: readonly number[], options?: InspectOptions): Promise<Map<number, ProcessFacts>>;
}

export interface CommandResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

/** Runs a program with an argv array (never a shell). A program that cannot start rejects. */
export type CommandRunner = (file: string, args: readonly string[], options: { timeoutMs: number }) => Promise<CommandResult>;

/** The real runner: execFile, no shell, no console window. A non-zero exit is a result, a spawn failure or a timeout rejects. */
export const runCommand: CommandRunner = (file, args, options) =>
  new Promise((resolve, reject) => {
    execFile(file, [...args], { timeout: options.timeoutMs, windowsHide: true, maxBuffer: 4 * 1024 * 1024, encoding: 'utf8' }, (error, stdout, stderr) => {
      if (error === null) {
        resolve({ code: 0, stdout, stderr });
        return;
      }
      const code = (error as NodeJS.ErrnoException & { code?: unknown }).code;
      if (typeof code === 'number') {
        resolve({ code, stdout, stderr });
        return;
      }
      reject(error);
    });
  });

export interface InspectorOptions {
  platform?: NodeJS.Platform;
  run?: CommandRunner;
  clock?: () => number;
  /** How long a found or absent answer is reused (the list polls every few seconds). Default 10 s. */
  ttlMs?: number;
  timeoutMs?: number;
}

const DEFAULT_TTL_MS = 10_000;
const DEFAULT_TIMEOUT_MS = 8_000;

/**
 * One PowerShell question for all the pids (no install, no native helper). Each line is `pid|name|FILETIME` or `pid|name|ERR:text` (access denied on a
 * protected process); a pid with no line does not exist. The pids are validated integers and the program gets an argv array, so nothing is interpolated from
 * outside.
 */
function windowsScript(pids: readonly number[]): string {
  const list = pids.join(',');
  return `Get-Process -Id ${list} -ErrorAction SilentlyContinue | ForEach-Object { try { $_.Id.ToString() + '|' + $_.ProcessName + '|' + $_.StartTime.ToFileTimeUtc() } catch { $_.Id.ToString() + '|' + $_.ProcessName + '|ERR:' + $_.Exception.Message.Replace('|', '/') } }`;
}

export function parseWindowsOutput(pids: readonly number[], stdout: string): Map<number, ProcessFacts> {
  const result = new Map<number, ProcessFacts>();
  for (const line of stdout.split(/\r?\n/)) {
    const parts = line.trim().split('|');
    if (parts.length < 3) {
      continue;
    }
    const pid = Number(parts[0]);
    if (!Number.isInteger(pid) || !pids.includes(pid)) {
      continue;
    }
    const rest = parts.slice(2).join('|');
    if (/^\d{15,19}$/.test(rest)) {
      result.set(pid, { state: 'found', pid, name: parts[1] ?? '', startFileTime: rest });
    } else {
      result.set(pid, { state: 'unknown', pid, reason: `the start time of the process ${pid} (${parts[1] ?? '?'}) cannot be read: ${rest.replace(/^ERR:/, '')}` });
    }
  }
  for (const pid of pids) {
    if (!result.has(pid)) {
      result.set(pid, { state: 'absent', pid });
    }
  }
  return result;
}

/** The OS-backed inspector: Windows through PowerShell; any other platform answers `unknown` (the registry format there is not measured). */
export function createProcessInspector(options: InspectorOptions = {}): ProcessInspector {
  const platform = options.platform ?? process.platform;
  const run = options.run ?? runCommand;
  const clock = options.clock ?? Date.now;
  const ttl = options.ttlMs ?? DEFAULT_TTL_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const cache = new Map<number, { at: number; facts: ProcessFacts }>();
  return {
    async inspect(pids, inspectOptions = {}): Promise<Map<number, ProcessFacts>> {
      const out = new Map<number, ProcessFacts>();
      const wanted = [...new Set(pids)];
      for (const pid of wanted) {
        if (!Number.isInteger(pid) || pid <= 0) {
          throw new RangeError(`pid must be a positive integer, got ${String(pid)}`);
        }
      }
      if (platform !== 'win32') {
        for (const pid of wanted) {
          out.set(pid, { state: 'unknown', pid, reason: `reading the start time of a process is implemented on Windows only (the procStart format of Claude Code on ${platform} was not measured)` });
        }
        return out;
      }
      const now = clock();
      const missing: number[] = [];
      for (const pid of wanted) {
        const hit = cache.get(pid);
        if (inspectOptions.fresh !== true && hit !== undefined && now - hit.at <= ttl) {
          out.set(pid, hit.facts);
        } else {
          missing.push(pid);
        }
      }
      if (missing.length === 0) {
        return out;
      }
      let facts: Map<number, ProcessFacts>;
      try {
        const answer = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', windowsScript(missing)], { timeoutMs });
        if (answer.code !== 0) {
          throw new Error(`powershell.exe exited with code ${String(answer.code)}: ${answer.stderr.trim().slice(0, 300)}`);
        }
        facts = parseWindowsOutput(missing, answer.stdout);
      } catch (error) {
        // A failed question is `unknown` for every pid asked, and is not cached.
        for (const pid of missing) {
          out.set(pid, { state: 'unknown', pid, reason: `the process start time cannot be read (${getErrorMessage(error)}): is powershell.exe available?` });
        }
        return out;
      }
      for (const [pid, answer] of facts) {
        out.set(pid, answer);
        if (answer.state !== 'unknown') {
          cache.set(pid, { at: now, facts: answer });
        }
      }
      return out;
    },
  };
}

const FILETIME = /^\d{15,19}$/;
/** The registry and the OS are compared with this tolerance (measured difference: 0). */
export const PROC_START_TOLERANCE_MS = 1_000;

export type IdentityVerdict =
  | { verdict: 'match'; name: string; startedAt: string }
  | { verdict: 'mismatch'; reason: string }
  | { verdict: 'absent'; reason: string }
  | { verdict: 'unknown'; reason: string };

/** FILETIME text to an ISO date (for messages only). */
export function fileTimeToIso(fileTime: string): string {
  return new Date(Number(BigInt(fileTime) / 10_000n - 11_644_473_600_000n)).toISOString();
}

/** Compares the `procStart` of a registry file with what the OS says about its pid. `unknown` whenever the proof is missing; never `match` by default. */
export function judgeIdentity(registryProcStart: string | undefined, facts: ProcessFacts): IdentityVerdict {
  if (facts.state === 'unknown') {
    return { verdict: 'unknown', reason: facts.reason };
  }
  if (facts.state === 'absent') {
    return { verdict: 'absent', reason: `no process has the pid ${facts.pid} any more` };
  }
  if (registryProcStart === undefined) {
    return { verdict: 'unknown', reason: 'the registry file has no procStart: nothing proves that the pid is still the process that wrote it' };
  }
  if (!FILETIME.test(registryProcStart)) {
    return { verdict: 'unknown', reason: `the procStart of the registry file (${JSON.stringify(registryProcStart.slice(0, 40))}) is not a Windows FILETIME: its format is not known` };
  }
  const delta = Math.abs(Number(BigInt(facts.startFileTime) - BigInt(registryProcStart))) / 10_000;
  if (delta <= PROC_START_TOLERANCE_MS) {
    return { verdict: 'match', name: facts.name, startedAt: fileTimeToIso(facts.startFileTime) };
  }
  return { verdict: 'mismatch', reason: `the pid ${facts.pid} is now ${facts.name} started ${fileTimeToIso(facts.startFileTime)}, not the process that wrote the registry file (started ${fileTimeToIso(registryProcStart)}): the pid was reused` };
}

/** Applies the verdict to a session read with the pid-only check. A `mismatch` or `absent` process is NOT alive; `unknown` keeps the pid answer and says so. */
export function applyIdentity(session: Session, facts: ProcessFacts): Session {
  const verdict = judgeIdentity(session.procStart, facts);
  if (verdict.verdict === 'match') {
    return { ...session, livenessCheck: 'proc-start' };
  }
  if (verdict.verdict === 'unknown') {
    return { ...session, livenessCheck: 'unknown', livenessDetail: verdict.reason };
  }
  // mismatch (pid reused) or absent (the process is gone)
  return { ...session, alive: false, livenessCheck: 'proc-start', livenessDetail: verdict.reason };
}

/** Only a `claude` program may be ended by this app. */
export function isClaudeProcessName(name: string): boolean {
  return /^claude(\.exe)?$/i.test(name.trim());
}

export type KillProof = { ok: true; name: string; startedAt: string } | { ok: false; reason: string };

/** The proof required right before a kill: the process is a claude program AND its start time matches the registry file. */
export function proveKillTarget(registryProcStart: string | undefined, facts: ProcessFacts): KillProof {
  const verdict = judgeIdentity(registryProcStart, facts);
  if (verdict.verdict !== 'match') {
    return { ok: false, reason: verdict.verdict === 'unknown' ? `the identity of the process cannot be proved: ${verdict.reason}` : verdict.reason };
  }
  if (!isClaudeProcessName(verdict.name)) {
    return { ok: false, reason: `the process ${facts.pid} is ${JSON.stringify(verdict.name)}, not a claude program` };
  }
  return { ok: true, name: verdict.name, startedAt: verdict.startedAt };
}

export interface TerminateOptions {
  platform?: NodeJS.Platform;
  run?: CommandRunner;
  kill?: (pid: number, signal: NodeJS.Signals) => void;
  isAlive?: (pid: number) => boolean;
  sleep?: (ms: number) => Promise<void>;
  /** Non-Windows: how long SIGTERM gets before SIGKILL. Default 3000. */
  graceMs?: number;
}

/**
 * Ends a process and its children. Windows: `taskkill /PID <pid> /T /F` through an argv array (no shell). Elsewhere: SIGTERM, then SIGKILL after the grace.
 * Returns when the signal was sent; the caller waits for the death. Throws with the program's own words when taskkill refuses.
 */
export async function terminateProcess(pid: number, options: TerminateOptions = {}): Promise<string> {
  if (!Number.isInteger(pid) || pid <= 1) {
    throw new RangeError(`pid must be an integer above 1, got ${String(pid)}`);
  }
  const platform = options.platform ?? process.platform;
  if (platform === 'win32') {
    const run = options.run ?? runCommand;
    const answer = await run('taskkill', ['/PID', String(pid), '/T', '/F'], { timeoutMs: 15_000 });
    if (answer.code !== 0) {
      throw new Error(`taskkill /PID ${pid} /T /F exited with code ${String(answer.code)}: ${`${answer.stderr}${answer.stdout}`.trim().slice(0, 300)}`);
    }
    return `taskkill /PID ${pid} /T /F`;
  }
  const kill = options.kill ?? ((target: number, signal: NodeJS.Signals) => process.kill(target, signal));
  const alive = options.isAlive ?? ((target: number) => isPidAlive(target));
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const grace = options.graceMs ?? 3_000;
  kill(pid, 'SIGTERM');
  const step = 100;
  for (let waited = 0; waited < grace; waited += step) {
    await sleep(step);
    if (!alive(pid)) {
      return `SIGTERM ${pid}`;
    }
  }
  kill(pid, 'SIGKILL');
  return `SIGTERM then SIGKILL ${pid}`;
}
