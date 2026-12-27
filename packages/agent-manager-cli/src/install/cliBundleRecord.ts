import { mkdir } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { CLI_BUNDLE_FILE, writeCliBundle } from '@wadeck-app/agent-manager-core';
import { getErrorMessage } from '../shared/errors.js';
import { AGENT_MANAGER_BUNDLE_NAME, UPDATER_BUNDLE_NAME, ownBundlePath } from './ownBundle.js';
import { currentVersion } from '../version.js';

/**
 * Writes `<config dir>/cli-bundle.json` ({node, bundle, version}, D78): the module backend runs `node <bundle> start` from it when the user presses
 * "Start the daemon". The staged module lives in the config folder, away from the npm package, so it cannot find the bundle itself. From the updater
 * bundle, the bundle is its sibling agent-manager.cjs. Returns the problem as one line (with the fix) instead of throwing, "" when written.
 */
export async function recordCliBundle(configDir: string): Promise<string> {
  try {
    const own = ownBundlePath();
    const bundle = basename(own).toLowerCase() === UPDATER_BUNDLE_NAME ? join(dirname(own), AGENT_MANAGER_BUNDLE_NAME) : own;
    await mkdir(configDir, { recursive: true });
    await writeCliBundle(configDir, { node: process.execPath, bundle, version: currentVersion() });
    return '';
  } catch (error) {
    return `${join(configDir, CLI_BUNDLE_FILE)} could not be written (${getErrorMessage(error)}): the "Start the daemon" button of the Agents page cannot work until it is. Fix the folder, then run: agent-manager cli register`;
  }
}
