import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getErrorMessage } from '../shared/errors.js';

/** Key of `<config folder>/config.yml`: false = the daemon only reports that it is older than the installed build (D62), never restarts itself (D65). */
export const DAEMON_SELF_RESTART_KEY = 'daemonSelfRestart';

export interface DaemonSelfRestartSetting {
  enabled: boolean;
  /** 'config.yml' when the file sets the key, 'default' otherwise (on). */
  source: 'config.yml' | 'default';
  file: string;
}

const KEY_LINE = /^daemonSelfRestart[ \t]*:(.*)$/;
const INDENTED_KEY_LINE = /^[ \t]+daemonSelfRestart[ \t]*:/;

/** The scalar of the line: inline comment and one pair of quotes removed. */
function scalarOf(rest: string): string {
  const trimmed = rest.replace(/(^|[ \t])#.*$/, '').trim();
  const quoted = /^(["'])(.*)\1$/.exec(trimmed);
  return quoted === null ? trimmed : quoted[2]!;
}

/**
 * Reads `daemonSelfRestart: true|false` (top-level line) from `<configDir>/config.yml`. A missing file or key is on, said in `source`.
 * An unreadable file, a value that is not true or false, a repeated key or an indented key throws with the file, the line and the fix: no silent default.
 */
export function readDaemonSelfRestart(configDir: string): DaemonSelfRestartSetting {
  const file = join(configDir, 'config.yml');
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { enabled: true, source: 'default', file };
    }
    throw new Error(`cannot read ${file} (${getErrorMessage(error)}). Fix: check the permissions of the file, or remove it`);
  }
  const lines = (text.startsWith('\uFEFF') ? text.slice(1) : text).split('\n').map((line) => line.replace(/\r$/, ''));
  const indented = lines.findIndex((line) => INDENTED_KEY_LINE.test(line));
  if (indented >= 0) {
    throw new Error(`${file} line ${indented + 1}: ${DAEMON_SELF_RESTART_KEY} is indented (nested under another key?): only a top-level line is read. Fix: write ${DAEMON_SELF_RESTART_KEY}: true or false at the start of the line`);
  }
  const found = lines.flatMap((line, index) => (KEY_LINE.test(line) ? [index] : []));
  if (found.length === 0) {
    return { enabled: true, source: 'default', file };
  }
  if (found.length > 1) {
    throw new Error(`${file}: ${DAEMON_SELF_RESTART_KEY} is set ${found.length} times (lines ${found.map((index) => index + 1).join(', ')}). Fix: keep one line`);
  }
  const value = scalarOf(KEY_LINE.exec(lines[found[0]!]!)![1]!);
  if (value !== 'true' && value !== 'false') {
    throw new Error(`${file} line ${found[0]! + 1}: ${DAEMON_SELF_RESTART_KEY} must be true or false, got ${JSON.stringify(value)}. Fix: set ${DAEMON_SELF_RESTART_KEY}: true or false (default true)`);
  }
  return { enabled: value === 'true', source: 'config.yml', file };
}
