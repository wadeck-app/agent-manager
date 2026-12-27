/**
 * Glue over the shared check (`scanLeftoverPlatformPackages` of @wadeck-app/shared-cli): before agent-manager-cli became one JavaScript
 * package (2026-12-01) it came with a platform package holding an unsigned Go executable. The shared function looks at the scope folders it is given;
 * this file points it at the two places that matter here and words the nested case, which `npm uninstall -g` cannot fix.
 * `agent-manager cli self-check` reports; nothing is ever deleted here.
 */
import { dirname, join } from 'node:path';
import {
  leftoverPlatformPackageWarnings as sharedWarnings,
  nestedScopeDir,
  scanLeftoverPlatformPackages,
  unreadableLeftoverWarnings,
  type LeftoverPlatformPackage,
  type LeftoverProbe,
} from '@wadeck-app/shared-cli';
import { ownBundlePath } from './ownBundle.js';

const CLI_NAME = 'agent-manager-cli';

/** The `@wadeck-app` folder this bundle is installed in: the bundle sits in `<scope>/agent-manager-cli/agent-manager.cjs`. */
export function ownScopeDir(): string {
  return dirname(dirname(ownBundlePath()));
}

/**
 * The warning lines (one per package found, then one per folder that could not be read), each with the fix: looks next to this package
 * (`<scope>/agent-manager-cli-<platform>`) and in the copy nested in it (a failed update may leave it). Empty when there is nothing.
 */
export function leftoverWarnings(scopeDir: string, probe?: LeftoverProbe): string[] {
  const nestedScope = nestedScopeDir(join(scopeDir, CLI_NAME));
  const scan = scanLeftoverPlatformPackages([scopeDir, nestedScope], { cliName: CLI_NAME, ...(probe ? { probe } : {}) });
  // The shared result carries name and path only: a finding is nested when its folder is the nested scope folder
  const isNested = (item: LeftoverPlatformPackage): boolean => dirname(item.path) === nestedScope;
  const topLevel = scan.found.filter((item) => !isNested(item));
  // The shared wording gives `npm uninstall -g`, which cannot remove a copy nested in this package: say what does
  const nestedLines = scan.found.filter(isNested).map(
    (item) =>
      `${item.name} is still installed at ${item.path}: it holds the old unsigned agent-manager executable, which agent-manager no longer uses and a company MDM can flag. ` +
      `Fix: npm uninstall -g ${item.name} cannot remove this nested copy; reinstall the package (npm install -g @wadeck-app/agent-manager-cli@latest) or delete the folder ${item.path}`,
  );
  return [
    ...sharedWarnings(topLevel, 'agent-manager'),
    ...nestedLines,
    ...unreadableLeftoverWarnings(scan.unreadable),
  ];
}
