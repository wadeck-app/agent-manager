import { resolveAppModuleManifest } from '../appModuleManifest.js';
import { readAppModuleVersion } from '../appmodule/registerAfterUpdate.js';

/**
 * The version of the INSTALLED build, read from disk (no network): the packaged app-module manifest next to agent-manager.cjs, which the bundle stamps with the same
 * BUNDLE_VERSION as the CLI. A running daemon cannot use its own stamped constant for this: that is the version it was started with. `baseDir` is the folder of the
 * running bundle (default: the one this code runs in). Throws with the reason and where it looked: the caller says it, there is no default version.
 */
export function installedVersionOnDisk(baseDir?: string): string {
  const manifest = baseDir === undefined ? resolveAppModuleManifest() : resolveAppModuleManifest(baseDir);
  const read = readAppModuleVersion(manifest);
  if ('version' in read) {
    return read.version;
  }
  throw new Error('error' in read ? read.error : `${manifest} does not exist any more`);
}
