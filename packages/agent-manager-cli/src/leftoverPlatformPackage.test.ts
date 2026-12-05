import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { findLeftoverPlatformPackages, leftoverPlatformPackageWarnings } from './leftoverPlatformPackage.js';

const scope = join('/g', 'node_modules', '@wadeck-app');
const nestedScope = join(scope, 'agent-manager-cli', 'node_modules', '@wadeck-app');

describe('findLeftoverPlatformPackages', () => {
  it('finds nothing next to a single-package install', () => {
    expect(findLeftoverPlatformPackages(scope, () => false)).toEqual([]);
  });

  it('finds an old platform package installed on its own, with its path', () => {
    const present = new Set([join(scope, 'agent-manager-cli-darwin-arm64')]);
    expect(findLeftoverPlatformPackages(scope, (path) => present.has(path))).toEqual([
      { name: '@wadeck-app/agent-manager-cli-darwin-arm64', path: join(scope, 'agent-manager-cli-darwin-arm64'), location: 'top-level' },
    ]);
  });

  it('finds the copy nested in agent-manager-cli, which a failed update may leave', () => {
    const present = new Set([join(nestedScope, 'agent-manager-cli-win32-x64')]);
    expect(findLeftoverPlatformPackages(scope, (path) => present.has(path))).toEqual([
      { name: '@wadeck-app/agent-manager-cli-win32-x64', path: join(nestedScope, 'agent-manager-cli-win32-x64'), location: 'nested' },
    ]);
  });

  it('looks at every platform the old releases shipped, top-level copies first then nested ones', () => {
    const found = findLeftoverPlatformPackages(scope, () => true);
    expect(found.map((item) => `${item.location}:${item.name}`)).toEqual([
      'top-level:@wadeck-app/agent-manager-cli-win32-x64',
      'top-level:@wadeck-app/agent-manager-cli-darwin-arm64',
      'top-level:@wadeck-app/agent-manager-cli-darwin-x64',
      'top-level:@wadeck-app/agent-manager-cli-linux-x64',
      'nested:@wadeck-app/agent-manager-cli-win32-x64',
      'nested:@wadeck-app/agent-manager-cli-darwin-arm64',
      'nested:@wadeck-app/agent-manager-cli-darwin-x64',
      'nested:@wadeck-app/agent-manager-cli-linux-x64',
    ]);
  });
});

describe('leftoverPlatformPackageWarnings', () => {
  it('names the package, its path and the exact command that removes it', () => {
    const [line] = leftoverPlatformPackageWarnings([{ name: '@wadeck-app/agent-manager-cli-darwin-arm64', path: '/g/x', location: 'top-level' }]);
    expect(line).toContain('@wadeck-app/agent-manager-cli-darwin-arm64 is still installed at /g/x');
    expect(line).toContain('Fix: npm uninstall -g @wadeck-app/agent-manager-cli-darwin-arm64');
  });

  it('for a nested copy says npm uninstall cannot remove it and gives the reinstall command and the folder', () => {
    const [line] = leftoverPlatformPackageWarnings([{ name: '@wadeck-app/agent-manager-cli-win32-x64', path: '/g/nested/x', location: 'nested' }]);
    expect(line).toContain('@wadeck-app/agent-manager-cli-win32-x64 is still installed at /g/nested/x');
    expect(line).toContain('Fix: npm uninstall -g @wadeck-app/agent-manager-cli-win32-x64 cannot remove this nested copy');
    expect(line).toContain('npm install -g @wadeck-app/agent-manager-cli@latest');
    expect(line).toContain('delete the folder /g/nested/x');
  });

  it('says nothing when there is nothing', () => {
    expect(leftoverPlatformPackageWarnings([])).toEqual([]);
  });
});
