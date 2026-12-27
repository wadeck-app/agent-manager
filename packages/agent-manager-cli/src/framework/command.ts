import type { Options, OptionSpecs } from './args.js';
import type { ExitCodeDoc } from './exitCodes.js';
import type { InvocationLog } from './invocationLog.js';

/** Where the CLI writes: one line per call, the newline is added by the writer. */
export interface Io {
  out: (line: string) => void;
  err: (line: string) => void;
}

/** What a command produced: the same result as a machine value (--json) and as human lines. */
export interface CommandOutput {
  json: unknown;
  lines: string[];
}

export interface Context {
  io: Io;
  env: NodeJS.ProcessEnv;
  cwd: string;
  configDir: string;
  options: Options;
  log: InvocationLog;
  /** The whole standard input as text (a command that takes its data there, e.g. `reply`). Undefined when the caller gave none. */
  stdin?: () => Promise<string>;
}

/** A command. Its name is the full name: `start`, `cli update`. */
export interface Command {
  name: string;
  summary: string;
  options: OptionSpecs;
  /** Required positional arguments. */
  args: string[];
  optionalArgs?: string[];
  /** The exit codes of this command beyond the shared 0, 1, 2 and 70 (printed by --help, tested). */
  exitCodes?: readonly ExitCodeDoc[];
  run: (context: Context, args: string[]) => CommandOutput | Promise<CommandOutput>;
}
