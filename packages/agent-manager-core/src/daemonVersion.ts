/** Two commands, in order; the same text everywhere the staleness is said (CLI status, module notice). */
export const RESTART_ADVICE = 'agent-manager stop, then agent-manager start --detach (live Web sessions are closed by stop and can be resumed)';

/** A source build (`0.0.0-local`, `0.0.0-dev`, `0.0.0-test`): not a CalVer release, never compared. */
export function isDevVersion(version: string): boolean {
  return version.startsWith('0.0.0');
}

/** "daemon runs X, installed Y: restart it to load the new version: <commands>". */
export function staleSentence(daemonVersion: string, installedVersion: string): string {
  return `daemon runs ${daemonVersion}, installed ${installedVersion}: restart it to load the new version: ${RESTART_ADVICE}`;
}

export type DaemonStaleness = { stale: false } | { stale: true; daemonVersion: string; installedVersion: string; text: string };

/**
 * Is the running daemon older (or simply different) than the installed build? `cli update` leaves a running daemon in place (decision D62), so it keeps the old code.
 * Not stale: same version, a dev build on either side (intentional), or a daemon that reports no version (nothing to compare).
 */
export function daemonStaleness(daemonVersion: string | undefined, installedVersion: string): DaemonStaleness {
  if (daemonVersion === undefined || daemonVersion === '' || daemonVersion === installedVersion || isDevVersion(daemonVersion) || isDevVersion(installedVersion)) {
    return { stale: false };
  }
  return { stale: true, daemonVersion, installedVersion, text: staleSentence(daemonVersion, installedVersion) };
}
