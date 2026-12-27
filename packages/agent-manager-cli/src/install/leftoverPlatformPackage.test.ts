import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import type { LeftoverProbe } from '@wadeck-app/shared-cli';
import { leftoverWarnings } from './leftoverPlatformPackage.js';

const scope = join('/g', 'node_modules', '@wadeck-app');
const nestedScope = join(scope, 'agent-manager-cli', 'node_modules', '@wadeck-app');

/** A probe: the listed paths are present, the `unreadable` ones fail with a reason, everything else is absent. */
function probeOf(present: string[], unreadable: string[] = []): LeftoverProbe {
  return (path) => (present.includes(path) ? 'present' : unreadable.includes(path) ? { unreadable: 'EACCES: permission denied' } : 'absent');
}

describe('leftoverWarnings', () => {
  it('says nothing next to a single-package install', () => {
    expect(leftoverWarnings(scope, probeOf([]))).toEqual([]);
  });

  it('names a package installed on its own, its path and the exact command that removes it', () => {
    const [line, ...rest] = leftoverWarnings(scope, probeOf([join(scope, 'agent-manager-cli-darwin-arm64')]));
    expect(rest).toEqual([]);
    expect(line).toContain(`@wadeck-app/agent-manager-cli-darwin-arm64 is still installed at ${join(scope, 'agent-manager-cli-darwin-arm64')}`);
    expect(line).toContain('Fix: npm uninstall -g @wadeck-app/agent-manager-cli-darwin-arm64');
    expect(line).not.toContain('cannot remove');
  });

  it('for the copy nested in agent-manager-cli says npm uninstall cannot remove it and gives the reinstall command and the folder', () => {
    const nestedPath = join(nestedScope, 'agent-manager-cli-win32-x64');
    const [line, ...rest] = leftoverWarnings(scope, probeOf([nestedPath]));
    expect(rest).toEqual([]);
    expect(line).toContain(`@wadeck-app/agent-manager-cli-win32-x64 is still installed at ${nestedPath}`);
    expect(line).toContain('Fix: npm uninstall -g @wadeck-app/agent-manager-cli-win32-x64 cannot remove this nested copy');
    expect(line).toContain('npm install -g @wadeck-app/agent-manager-cli@latest');
    expect(line).toContain(`delete the folder ${nestedPath}`);
  });

  it('looks at the four platforms in both places', () => {
    expect(leftoverWarnings(scope, () => 'present')).toHaveLength(8);
  });

  it('an unreadable folder gives a visible warning with the path and the reason, never silence', () => {
    const unreadablePath = join(nestedScope, 'agent-manager-cli-linux-x64');
    const [line, ...rest] = leftoverWarnings(scope, probeOf([], [unreadablePath]));
    expect(rest).toEqual([]);
    expect(line).toContain(`could not check ${unreadablePath}`);
    expect(line).toContain('EACCES: permission denied');
  });
});
