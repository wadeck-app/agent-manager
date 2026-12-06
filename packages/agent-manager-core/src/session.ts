/** busy and idle are the two states the registry `status` gives; any other value (observed: "waiting") is `other`, its raw text stays in `status`. */
export type StatusGroup = 'busy' | 'idle' | 'other';

/**
 * How `alive` was decided.
 *   - 'pid-only': the process exists (no start-time comparison was asked: callers that did not give an inspector, or a dead pid).
 *   - 'proc-start': the registry `procStart` was compared with the OS start time (decision 30). A match is alive; a mismatch (pid reused) or a vanished process
 *     is NOT alive and `livenessDetail` says why.
 *   - 'unknown': the comparison was asked and could not be made (no procStart in the file, PowerShell failed, a platform where the format is not measured).
 *     `alive` keeps the pid answer so that nothing is shown dead, adopted or resumed on a guess, but no destructive action may rely on it: only 'proc-start' proves it.
 */
export type LivenessCheck = 'pid-only' | 'proc-start' | 'unknown';

/** One `<pid>.json` of the Claude Code session registry, plus what is derived from it. Unknown fields of the file are ignored. */
export interface Session {
  /** The registry file this session was read from (name only). */
  file: string;
  pid: number;
  sessionId: string;
  cwd: string;
  /** Last directory of `cwd` ("shop" for C:\work\shop). */
  folder: string;
  /** Epoch ms. */
  startedAt?: number;
  /** Process start time as the registry writes it (a Windows FILETIME as text). Compared with the OS start time when the reader is given an inspector (see LivenessCheck). */
  procStart?: string;
  /** Claude Code version. */
  version?: string;
  peerProtocol?: number;
  kind?: string;
  entrypoint?: string;
  /** The name of the session, when it has one. */
  name?: string;
  nameSource?: string;
  /** Raw registry status ("busy", "idle", "waiting", ...). */
  status: string;
  statusGroup: StatusGroup;
  /** What a "waiting" session waits for ("permission prompt"), when the registry says. */
  waitingFor?: string;
  /** Epoch ms. */
  updatedAt?: number;
  /** Epoch ms. */
  statusUpdatedAt?: number;
  /** now - statusUpdatedAt, never negative; absent when the registry has no statusUpdatedAt. */
  statusAgeMs?: number;
  messagingSocketPath?: string;
  alive: boolean;
  livenessCheck: LivenessCheck;
  /** Why the check says 'unknown', or why a process that exists is not this session (pid reused). */
  livenessDetail?: string;
  /** Only on a row made from the record of a terminal that runs OpenCode or Codex (#189): there is no registry file, the terminal is found by this address. Never read from a registry file. */
  hcTerminal?: { address: string; tool: 'opencode' | 'codex' };
}

/** A registry file that could not become a Session: shown by the UI, never dropped silently. */
export interface UnreadableFile {
  file: string;
  reason: string;
}

export type RegistryErrorCode = 'missing-dir' | 'not-a-directory' | 'unreadable-dir';

export interface RegistryError {
  code: RegistryErrorCode;
  /** What happened, naming the folder. */
  message: string;
  /** What to do about it. */
  hint: string;
}

export type RegistryResult =
  | { ok: true; dir: string; sessions: Session[]; unreadable: UnreadableFile[] }
  // No `sessions` on purpose: a caller that forgets to test `ok` cannot show an empty list as if the registry was empty.
  | { ok: false; dir: string; error: RegistryError };
