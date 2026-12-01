/**
 * Before agent-manager-cli became one JavaScript package (2026-12-01) it came with a platform package holding a Go executable
 * (`agent-manager.exe` / `agent-manager`), unsigned: a company MDM can flag it. An update removes the copy nested in `agent-manager-cli`,
 * but a copy installed on its own (a top-level `@wadeck-app/agent-manager-cli-<platform>` of an older global install) may stay on disk.
 * `agent-manager cli self-check` says so and gives the command that removes it; nothing is ever deleted here.
 */
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ownBundlePath } from './ownBundle.js';

export const LEFTOVER_PLATFORM_PACKAGES = ['agent-manager-cli-win32-x64', 'agent-manager-cli-darwin-arm64', 'agent-manager-cli-darwin-x64', 'agent-manager-cli-linux-x64'] as const;

export interface LeftoverPlatformPackage {
  /** The package name, e.g. `@wadeck-app/agent-manager-cli-darwin-arm64`. */
  name: string;
  path: string;
}

/** The old platform packages installed next to this package (`<node_modules>/@wadeck-app/agent-manager-cli`), empty when there is none. */
export function findLeftoverPlatformPackages(scopeDir: string, exists: (path: string) => boolean = existsSync): LeftoverPlatformPackage[] {
  return LEFTOVER_PLATFORM_PACKAGES.filter((name) => exists(join(scopeDir, name))).map((name) => ({ name: `@wadeck-app/${name}`, path: join(scopeDir, name) }));
}

/** The `@wadeck-app` folder this bundle is installed in: the bundle sits in `<scope>/agent-manager-cli/agent-manager.cjs`. */
export function ownScopeDir(): string {
  return dirname(dirname(ownBundlePath()));
}

/** The warning lines for what was found, one per package, each with the exact command that removes it. */
export function leftoverPlatformPackageWarnings(found: readonly LeftoverPlatformPackage[]): string[] {
  return found.map(
    (item) =>
      `${item.name} is still installed at ${item.path}: it holds the old unsigned agent-manager executable, which agent-manager no longer uses and a company MDM can flag. Fix: npm uninstall -g ${item.name}`,
  );
}
