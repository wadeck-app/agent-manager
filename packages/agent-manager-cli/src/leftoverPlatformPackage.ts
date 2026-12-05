/**
 * Before agent-manager-cli became one JavaScript package (2026-12-01) it came with a platform package holding a Go executable
 * (`agent-manager.exe` / `agent-manager`), unsigned: a company MDM can flag it. An update removes the copy nested in `agent-manager-cli`
 * (a failed update may leave it), but a copy installed on its own (a top-level `@wadeck-app/agent-manager-cli-<platform>` of an older global install) may stay on disk.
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
  /** `top-level`: next to this package (`npm uninstall -g <name>` removes it). `nested`: inside this package's own node_modules (a failed update may leave it; `npm uninstall -g <name>` cannot remove it). */
  location: 'top-level' | 'nested';
}

/**
 * The old platform packages installed next to this package (`<scope>/agent-manager-cli-<platform>`) and the copies nested in it
 * (`<scope>/agent-manager-cli/node_modules/@wadeck-app/agent-manager-cli-<platform>`), empty when there is none. Top-level ones come first.
 */
export function findLeftoverPlatformPackages(scopeDir: string, exists: (path: string) => boolean = existsSync): LeftoverPlatformPackage[] {
  const places: Array<{ dir: string; location: LeftoverPlatformPackage['location'] }> = [
    { dir: scopeDir, location: 'top-level' },
    { dir: join(scopeDir, 'agent-manager-cli', 'node_modules', '@wadeck-app'), location: 'nested' },
  ];
  return places.flatMap(({ dir, location }) =>
    LEFTOVER_PLATFORM_PACKAGES.filter((name) => exists(join(dir, name))).map((name) => ({ name: `@wadeck-app/${name}`, path: join(dir, name), location })),
  );
}

/** The `@wadeck-app` folder this bundle is installed in: the bundle sits in `<scope>/agent-manager-cli/agent-manager.cjs`. */
export function ownScopeDir(): string {
  return dirname(dirname(ownBundlePath()));
}

/** The warning lines for what was found, one per package, each with the exact command that removes it. */
export function leftoverPlatformPackageWarnings(found: readonly LeftoverPlatformPackage[]): string[] {
  return found.map((item) => {
    const fix =
      item.location === 'nested'
        ? `npm uninstall -g ${item.name} cannot remove this nested copy; reinstall the package (npm install -g @wadeck-app/agent-manager-cli@latest) or delete the folder ${item.path}`
        : `npm uninstall -g ${item.name}`;
    return `${item.name} is still installed at ${item.path}: it holds the old unsigned agent-manager executable, which agent-manager no longer uses and a company MDM can flag. Fix: ${fix}`;
  });
}
