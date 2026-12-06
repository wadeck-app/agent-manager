import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getErrorMessage } from '@wadeck-app/agent-manager-core';

/**
 * The version of the module that is running = the version of the installed build (the bundle stamps the same BUNDLE_VERSION in the CLI and in this manifest).
 * `backendDir` is the folder of backend.cjs (`<module>/api-backend`); the manifest.json is one level up. Throws with the reason: the caller says it, no default.
 */
export function readInstalledVersion(backendDir: string | undefined): string {
  if (backendDir === undefined) {
    throw new Error('cannot locate the module folder (the backend is not running as a CommonJS file, so __dirname is unknown)');
  }
  const file = join(backendDir, '..', 'manifest.json');
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`cannot read ${file} (${getErrorMessage(error)})`);
  }
  const version = (parsed as { version?: unknown } | null)?.version;
  if (typeof version !== 'string' || version === '') {
    throw new Error(`${file} has no "version" string`);
  }
  return version;
}

/** The installed version as the running module can know it: the manifest.json next to its own api-backend/ folder. */
export function installedVersionOfRunningModule(): string {
  return readInstalledVersion(typeof __dirname === 'string' ? __dirname : undefined);
}
