import { daemonStaleness, getErrorMessage, isDevVersion, RESTART_ADVICE } from '@wadeck-app/agent-manager-core';
import type { DaemonApi } from './daemonApi.js';

/**
 * The sentence of the "daemon older than the installed build" notice (decision D62: `cli update` leaves a running daemon in place, so it keeps the old code;
 * it is said, never restarted). Empty when there is nothing to say: the daemon cannot be asked (the other banners say why), reports no version, is a dev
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
  return staleness.stale ? staleness.text : '';
}
