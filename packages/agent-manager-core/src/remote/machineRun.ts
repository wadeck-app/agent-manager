import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { getErrorMessage } from '../util/errors.js';
import { LIST_COMMAND, MANIFEST_TTL, MANIFEST_WHY, PayloadError, buildManifest, manifestCommandLine, parseReplyPayload, parseSessionsList, replyCommand } from './protocol.js';
import type { RemoteReplyPayload, SessionsListPayload } from './protocol.js';
import { RemoteError } from './remoteTransport.js';
import type { AskForSetResult, RemoteReplyRequest, RemoteTransport } from './remoteTransport.js';

/*
 * The `machine run` implementation of RemoteTransport. Facts read in `machine help run` / `machine help exit-codes` (research/cross-machine-agents.md):
 *  - the argv is an array, never a shell string; everything after `--` is the command, sent as written;
 *  - `--json` prints ONE document for every outcome: type result | refused | error, a stable `code`, `exitCode` (the remote one), `stdout`, `stderr`;
 *  - the text of a reply goes on STDIN (`--stdin -`): data, never part of the command line nor a log.
 * Never run against a real peer by a test: tests give a fake MachineRunner.
 */

export interface MachineRun {
  code: number | null;
  stdout: string;
  stderr: string;
}

export interface MachineRunner {
  /** Starts the `machine` program with an argument array (no shell). Throws a RemoteError 'machine-missing' when it cannot start. */
  run(args: readonly string[], options: { stdin?: string; timeoutMs: number }): Promise<MachineRun>;
}

const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;
/** `machine run` waits up to this long for the owner of a peer when a reply is held (the doc: `--wait 30s`). */
const REPLY_WAIT = '30s';
/** The list is a background read: a process that does not end within this is stopped (the doc says 5 s per peer; `machine run` tries addresses 3 s each, latency not measured). */
export const LIST_TIMEOUT_MS = 10_000;
/** A send waits for a wake and for the owner of a held request (REPLY_WAIT), then the command. */
export const REPLY_TIMEOUT_MS = 90_000;
const WAKE_TIMEOUT_MS = 90_000;

export const MACHINE_ENV = 'AGENT_MANAGER_MACHINE_BIN';

export interface MachineCommand {
  command: string;
  args: readonly string[];
}

/**
 * The program that runs `machine`. `AGENT_MANAGER_MACHINE_BIN` (a path of an executable or of a .js file run with node) wins; else `machine` on the PATH,
 * except on Windows where the npm shim `machine.cmd` cannot be started without a shell: the `machine.js` it points to is run with this node. Nothing is
 * guessed beyond that one layout; a program that is not found fails with the fix (RemoteError machine-missing).
 */
export function resolveMachineCommand(env: NodeJS.ProcessEnv, platform: NodeJS.Platform = process.platform, exists: (path: string) => boolean = existsSync): MachineCommand {
  const explicit = env[MACHINE_ENV];
  if (explicit !== undefined && explicit.trim() !== '') {
    return explicit.endsWith('.js') || explicit.endsWith('.cjs') || explicit.endsWith('.mjs') ? { command: process.execPath, args: [explicit] } : { command: explicit, args: [] };
  }
  if (platform === 'win32') {
    for (const dir of (env['PATH'] ?? env['Path'] ?? '').split(delimiter).filter((part) => part !== '')) {
      if (exists(join(dir, 'machine.cmd'))) {
        const script = join(dirname(join(dir, 'machine.cmd')), 'node_modules', '@wadeck-app', 'machine-cli', 'bin', 'machine.js');
        if (exists(script)) {
          return { command: process.execPath, args: [script] };
        }
        throw new RemoteError('machine-missing', `the machine tool was found (${join(dir, 'machine.cmd')}) but cannot be started from here (${script} is missing)`, `set ${MACHINE_ENV} to the path of machine.js`);
      }
    }
  }
  return { command: 'machine', args: [] };
}

export const MACHINE_MISSING_FIX = `install the machine tool so that 'machine --version' works in a terminal, then restart agent-manager (or set ${MACHINE_ENV} to the path of machine.js)`;

/** The real runner: spawn, no shell, bounded output, a timeout that stops the child. */
export function createMachineRunner(env: () => NodeJS.ProcessEnv = (): NodeJS.ProcessEnv => process.env): MachineRunner {
  return {
    run(args, options) {
      const target = resolveMachineCommand(env());
      return new Promise((resolve, reject) => {
        let settled = false;
        let stdout = '';
        let stderr = '';
        let overflow = false;
        const child = spawn(target.command, [...target.args, ...args], { env: env(), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, shell: false });
        const finish = (action: () => void): void => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            action();
          }
        };
        const timer = setTimeout(() => {
          child.kill();
          finish(() => reject(new RemoteError('timeout', `the machine tool did not finish within ${options.timeoutMs} ms and was stopped`, 'retry in a minute')));
        }, options.timeoutMs);
        const collector = (append: (text: string) => void): ((chunk: Buffer) => void) => {
          const decoder = new StringDecoder('utf8');
          let bytes = 0;
          return (chunk) => {
            if (overflow) {
              return;
            }
            bytes += chunk.length;
            if (bytes > MAX_OUTPUT_BYTES) {
              overflow = true;
              child.kill();
              return;
            }
            append(decoder.write(chunk));
          };
        };
        child.stdout.on('data', collector((text) => {
          stdout += text;
        }));
        child.stderr.on('data', collector((text) => {
          stderr += text;
        }));
        child.once('error', (error: NodeJS.ErrnoException) => {
          finish(() => reject(new RemoteError('machine-missing', `the program '${target.command}' cannot be started (${error.code ?? 'error'}: ${getErrorMessage(error)})`, MACHINE_MISSING_FIX)));
        });
        child.once('close', (code) => {
          finish(() => {
            if (overflow) {
              reject(new RemoteError('bad-answer', `the machine tool printed more than ${MAX_OUTPUT_BYTES} bytes`, 'update it with: machine cli update'));
            } else {
              resolve({ code, stdout, stderr });
            }
          });
        });
        // A stdin error (the child ended early) is reported by its exit, not twice.
        child.stdin.on('error', () => undefined);
        child.stdin.end(options.stdin ?? '');
      });
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// The answer of `machine run --json`
// ---------------------------------------------------------------------------------------------------------------------------------------------------

interface RunDocument {
  type: string;
  code: string;
  message: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

function readDocument(run: MachineRun): RunDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(run.stdout);
  } catch {
    const detail = run.stderr.replace(/\s+/g, ' ').trim().slice(0, 200);
    throw new RemoteError('bad-answer', `the machine tool gave no readable answer (exit ${String(run.code)}${detail === '' ? '' : `: ${detail}`})`, 'update it with: machine cli update');
  }
  const doc = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? Object.fromEntries(Object.entries(parsed)) : {};
  const text = (key: string): string => (typeof doc[key] === 'string' ? doc[key] : '');
  return {
    type: text('type'),
    code: text('code'),
    message: text('message'),
    exitCode: typeof doc['exitCode'] === 'number' ? doc['exitCode'] : null,
    stdout: text('stdout'),
    stderr: text('stderr'),
    timedOut: doc['timedOut'] === true,
  };
}

const NOT_ALLOWED_CODES = new Set(['refused:not-allowed', 'refused:cannot-be-allowed', 'refused:deny-listed', 'refused:input-not-allowed', 'refused:input-declaration-missing']);

function notAllowed(peer: string, doc: RunDocument): RemoteError {
  const blocked = doc.code === 'refused:deny-listed' || doc.code === 'refused:cannot-be-allowed';
  const fix = blocked
    ? `the owner of ${peer} blocked this command: ask them to unblock it, then retry`
    : `use the "Ask for access" button; then the owner of ${peer} approves it`;
  return new RemoteError('not-allowed', `${peer} does not allow this app to do that yet${doc.message === '' ? '' : ` (${doc.message})`}`, fix);
}

/** Turns the document of a call that did not run the command to the end into a RemoteError; returns the stdout of a command that succeeded. */
function stdoutOrThrow(peer: string, run: MachineRun, verb: string): string {
  const doc = readDocument(run);
  if (doc.type === 'result' && doc.exitCode === 0 && !doc.timedOut) {
    return doc.stdout;
  }
  if (doc.type === 'result') {
    if (doc.timedOut) {
      throw new RemoteError('timeout', `${peer} did not finish in time`, 'retry in a minute');
    }
    const line = doc.stderr.replace(/\s+/g, ' ').trim().slice(0, 300);
    // A usage error (exit 2) of agent-manager on the peer: the verb does not exist there.
    if (doc.exitCode === 2 || /unknown (sub)?command/i.test(doc.stderr)) {
      throw new RemoteError('old-version', `${peer} runs an older agent-manager that cannot do this${line === '' ? '' : ` (${line})`}`, `on ${peer}, run: agent-manager cli update`);
    }
    throw new RemoteError('remote-failed', `${peer} could not do it (exit ${String(doc.exitCode)})${line === '' ? '' : `: ${line}`}`, 'the message above comes from that machine: fix it there, then retry');
  }
  if (NOT_ALLOWED_CODES.has(doc.code)) {
    throw notAllowed(peer, doc);
  }
  switch (doc.code) {
    case 'unreachable':
      throw new RemoteError('unreachable', `${peer} cannot be reached (offline or asleep)${doc.message === '' ? '' : `: ${doc.message}`}`, `use the Wake button, or start ${peer} by hand`);
    case 'timeout':
      throw new RemoteError('timeout', `${peer} did not answer in time${doc.message === '' ? '' : `: ${doc.message}`}`, `retry; if it repeats, run: machine ping ${peer}`);
    case 'denied':
      throw new RemoteError('denied', `the owner of ${peer} denied the request${doc.message === '' ? '' : `: ${doc.message}`}`, 'ask them to allow it, or press "Ask for access" again');
    case 'target-too-old':
      throw new RemoteError('old-version', `the machine tool on ${peer} is too old for this`, `on ${peer}, run: machine cli update`);
    case 'unknown-machine':
      throw new RemoteError('unknown-machine', `no machine '${peer}' in this network`, 'run: machine list');
    default:
      throw new RemoteError('remote-failed', `the call to ${peer} failed (${doc.code === '' ? doc.type : doc.code}${doc.message === '' ? '' : `: ${doc.message}`})`, `run: machine ping ${peer}`);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Text rules of the stdin entry (utf8-text: no NUL, tab, CR or other control character, no bidi control)
// ---------------------------------------------------------------------------------------------------------------------------------------------------

/** 64k is the declared maximum of the reply entry (bytes). */
export const REPLY_TEXT_MAX_BYTES = 64 * 1024;
// eslint-disable-next-line no-control-regex
const FORBIDDEN_CONTROL = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

/** The text as it may travel on the stdin of the peer: CRLF becomes LF (an editor artefact), anything else the rule refuses is refused here with the reason. */
export function prepareStdinText(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n');
  if (normalized.trim() === '') {
    throw new RemoteError('invalid-request', 'the message is empty', 'type a message');
  }
  const bad = FORBIDDEN_CONTROL.exec(normalized);
  if (bad !== null) {
    const code = bad[0].codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0') ?? '?';
    throw new RemoteError('invalid-request', `the message contains a character that cannot be sent (U+${code}: a tab or another control character)`, 'replace the tab by spaces and remove the control character, then send again');
  }
  if (Buffer.byteLength(normalized, 'utf8') > REPLY_TEXT_MAX_BYTES) {
    throw new RemoteError('invalid-request', `the message is larger than ${REPLY_TEXT_MAX_BYTES / 1024} KiB`, 'shorten it');
  }
  return normalized;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
/** A peer is given to `machine run` as ONE argv element: no option look-alike, no separator, no whitespace. */
const PEER = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

function assertPeer(peer: string): void {
  if (!PEER.test(peer)) {
    throw new RemoteError('invalid-request', `'${peer.slice(0, 40)}' is not a machine name (letters, digits, '.', '_' and '-')`, 'run: machine list');
  }
}

function failBad(peer: string, error: unknown, what: string): never {
  if (error instanceof PayloadError) {
    if (error.old) {
      throw new RemoteError('old-version', `${peer} answers in a format this version does not know (${getErrorMessage(error)})`, `run: agent-manager cli update (here and on ${peer})`);
    }
    throw new RemoteError('bad-answer', `${peer}: ${what}: ${getErrorMessage(error)}`, 'retry; if it repeats, run on that machine: agent-manager sessions list');
  }
  throw error;
}

function parseJsonText(peer: string, text: string, what: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new RemoteError('bad-answer', `${peer}: ${what} is not readable (${text.replace(/\s+/g, ' ').trim().slice(0, 120)})`, `on ${peer}, run: agent-manager cli update`);
  }
}

export interface MachineRunOptions {
  runner: MachineRunner;
}

/**
 * Argv of each call, built here and nowhere else (the allow-list): `list` is a background read (`--no-wait --no-wake`), `reply` a user action
 * (`--wake` only when the click allows it, `--wait 30s`, text on stdin).
 */
export function listArgv(peer: string): string[] {
  assertPeer(peer);
  return ['run', peer, '--json', '--no-wait', '--no-wake', '--', ...LIST_COMMAND];
}

export function replyArgv(peer: string, request: Pick<RemoteReplyRequest, 'sessionId' | 'messageId' | 'origin' | 'allowWake'>): string[] {
  assertPeer(peer);
  if (!UUID.test(request.sessionId)) {
    throw new RemoteError('invalid-request', `'${request.sessionId.slice(0, 40)}' is not a Claude session id (a UUID)`, 'only Claude Code agents can be reached for now');
  }
  if (!UUID.test(request.messageId)) {
    throw new RemoteError('invalid-request', `the message id '${request.messageId.slice(0, 40)}' is not a UUID`, 'use a UUID (the same one on a retry)');
  }
  if (!NAME.test(request.origin)) {
    throw new RemoteError('invalid-request', `the origin label '${request.origin.slice(0, 40)}' is not a name token`, 'use originLabel(<machine>)');
  }
  return ['run', peer, '--json', request.allowWake === true ? '--wake' : '--no-wake', '--stdin', '-', '--wait', REPLY_WAIT, '--', ...replyCommand(request.sessionId, request.messageId, request.origin)];
}

export function askForSetArgv(peer: string): string[] {
  assertPeer(peer);
  return ['batch-allow', peer, '--manifest', '-', '--ttl', MANIFEST_TTL, '--why', MANIFEST_WHY, '--no-wake'];
}

export function wakeArgv(peer: string): string[] {
  assertPeer(peer);
  return ['wake', peer, '--json'];
}

export function createMachineRunTransport(options: MachineRunOptions): RemoteTransport {
  const { runner } = options;
  return {
    async list(peer): Promise<SessionsListPayload> {
      const run = await runner.run(listArgv(peer), { timeoutMs: LIST_TIMEOUT_MS });
      const out = stdoutOrThrow(peer, run, 'sessions list');
      try {
        return parseSessionsList(parseJsonText(peer, out, 'the list'));
      } catch (error) {
        return failBad(peer, error, 'the list is not valid');
      }
    },
    async reply(peer, request): Promise<RemoteReplyPayload> {
      const stdin = prepareStdinText(request.text);
      const argv = replyArgv(peer, request);
      const run = await runner.run(argv, { stdin, timeoutMs: REPLY_TIMEOUT_MS });
      const out = stdoutOrThrow(peer, run, 'reply');
      try {
        return parseReplyPayload(parseJsonText(peer, out, 'the delivery record'));
      } catch (error) {
        return failBad(peer, error, 'the delivery record is not valid');
      }
    },
    async askForSet(peer): Promise<AskForSetResult> {
      const run = await runner.run(askForSetArgv(peer), { stdin: JSON.stringify(buildManifest()), timeoutMs: WAKE_TIMEOUT_MS });
      const summary = `${run.stdout}\n${run.stderr}`.trim().slice(0, 4000);
      switch (run.code) {
        case 0:
          return { summary };
        case 3:
          throw new RemoteError('unknown-machine', `no machine '${peer}' in this network`, 'run: machine list');
        case 255:
          throw new RemoteError('unreachable', `${peer} cannot be reached, or its machine tool is too old for this${summary === '' ? '' : ` (${summary.replace(/\s+/g, ' ').slice(0, 200)})`}`, `start ${peer}, then run: machine ping ${peer}`);
        default:
          throw new RemoteError('remote-failed', `${peer} refused the request (exit ${String(run.code)})${summary === '' ? '' : `: ${summary.replace(/\s+/g, ' ').slice(0, 300)}`}`, `check the request first with: ${manifestCommandLine(peer, 'check')}`);
      }
    },
    async wake(peer): Promise<void> {
      const run = await runner.run(wakeArgv(peer), { timeoutMs: WAKE_TIMEOUT_MS });
      if (run.code !== 0) {
        const line = `${run.stderr} ${run.stdout}`.replace(/\s+/g, ' ').trim().slice(0, 200);
        throw new RemoteError('unreachable', `${peer} did not answer after the wake${line === '' ? '' : ` (${line})`}`, `${peer} did not wake: check that it is plugged in, then run: machine wake-info ${peer}`);
      }
    },
  };
}
