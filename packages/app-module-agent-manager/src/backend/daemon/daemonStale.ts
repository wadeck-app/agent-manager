import { daemonStaleness, getErrorMessage, isDevVersion, RESTART_ADVICE } from '@wadeck-app/agent-manager-core';
import type { DaemonApi } from './daemonApi.js';
// violations-suppress: ts/no-deep-relative the module's own commons/ contract, one level above this subfolder
import type { DaemonStatusDto } from '../../commons/api.js';

/**
 * The sentence of the "daemon older than the installed build" notice (decision D62: `cli update` leaves a running daemon in place, so it keeps the old code;
 * it is said, and since D65 the daemon restarts itself when no Web session is live: the sentence says which). Empty when there is nothing to say: the daemon cannot be asked (the other banners say why), reports no version, is a dev
 * build, or runs the installed version. When the installed version cannot be read the sentence says so (never a silent "all good").
 */
export async function daemonStaleText(daemon: DaemonApi, installedVersion: () => string): Promise<string> {
  let daemonVersion: string | undefined;
  try {
    daemonVersion = await daemon.version();
  } catch {
    // The daemon went away between the list and this question: the list answer (ownedError) already says what is wrong.
    return '';
  }
  if (daemonVersion === undefined || daemonVersion === '' || isDevVersion(daemonVersion)) {
    return '';
  }
  let installed: string;
  try {
    installed = installedVersion();
  } catch (error) {
    return `The daemon runs ${daemonVersion} but the installed version cannot be read, so it is not known whether it is outdated (${getErrorMessage(error)}). If you updated agent-manager, restart the daemon: ${RESTART_ADVICE}`;
  }
  const staleness = daemonStaleness(daemonVersion, installed);
  if (!staleness.stale) {
    return '';
  }
  return withSelfRestart(staleness, await selfRestartOf(daemon));
}

type SelfRestart = NonNullable<DaemonStatusDto['selfRestart']>;

/** What the daemon says about its own restart (D65); undefined for a daemon older than the feature or one that cannot be asked now (the plain sentence says what to do). */
async function selfRestartOf(daemon: DaemonApi): Promise<SelfRestart | undefined> {
  try {
    return (await daemon.status()).selfRestart;
  } catch {
    return undefined;
  }
}

/** The notice of a stale daemon, said according to what the daemon does about it. The manual command stays in every variant. */
function withSelfRestart(staleness: { daemonVersion: string; installedVersion: string; text: string }, selfRestart: SelfRestart | undefined): string {
  const head = `daemon runs ${staleness.daemonVersion}, installed ${staleness.installedVersion}: `;
  const manual = `To restart it now: ${RESTART_ADVICE}`;
  if (selfRestart === undefined) {
    return staleness.text;
  }
  if (!selfRestart.enabled) {
    return `${staleness.text} (the automatic restart is off: daemonSelfRestart: false in config.yml)`;
  }
  if (selfRestart.failure !== null) {
    return `${head}the automatic restart failed: ${selfRestart.failure}. ${manual}`;
  }
  if (selfRestart.pending) {
    const waits = selfRestart.waitingFor > 0 ? `the live Web sessions end (${selfRestart.waitingFor})` : 'the start or switch in progress ends';
    return `${head}the daemon restarts itself when ${waits}. ${manual}`;
  }
  return `${head}the daemon restarts itself at its next check (every minute). ${manual}`;
}
