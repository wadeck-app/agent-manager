import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { removeTempDir } from './testHelpers.js';

const TEMPLATE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../ci/templates/bin-shim.js.tmpl');

interface Deps {
  platform: string;
  arch: string;
  args: string[];
  env: NodeJS.ProcessEnv;
  nodePath: string;
  bundlePath: string;
  exists: (p: string) => boolean;
  execFile: (bin: string, args: string[], opts: { stdio: string; env: NodeJS.ProcessEnv; windowsHide: boolean }) => void;
  stderr: { write: (s: string) => void };
}
type Run = (deps: Deps) => number;

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-manager-shim-'));
});
afterEach(() => removeTempDir(dir));

/** Renders the shared template as generate-dist-package.sh does for this CLI (PLATFORMS and INJECT_BUNDLE_OVERRIDE=1 of the workflow) and loads it as a CommonJS module. */
function loadShim(inject = 'true'): { run: Run; source: string } {
  const source = fs
    .readFileSync(TEMPLATE, 'utf8')
    .replace(/\{\{CLI_NAME\}\}/g, 'agent-manager')
    .replace(/\{\{PKG_NAME\}\}/g, '@wadeck-app/agent-manager-cli')
    .replace(/\{\{PLATFORMS\}\}/g, 'win32-x64,darwin-arm64,linux-x64')
    .replace(/\{\{INJECT_BUNDLE_OVERRIDE\}\}/g, inject);
  const file = path.join(dir, 'agent-manager.cjs');
  fs.writeFileSync(file, source);
  return { run: (createRequire(import.meta.url)(file) as { run: Run }).run, source };
}

function fakeDeps(overrides: Partial<Deps> = {}): { deps: Deps; calls: Array<{ bin: string; args: string[]; stdio: string; env: NodeJS.ProcessEnv }>; err: string[] } {
  const calls: Array<{ bin: string; args: string[]; stdio: string; env: NodeJS.ProcessEnv }> = [];
  const err: string[] = [];
  const deps: Deps = {
    platform: 'linux',
    arch: 'x64',
    args: ['status'],
    env: { A: '1' },
    nodePath: '/usr/bin/node',
    bundlePath: '/pkg/agent-manager.cjs',
    exists: () => true,
    execFile: (bin, args, opts) => void calls.push({ bin, args, stdio: opts.stdio, env: opts.env }),
    stderr: { write: (s) => void err.push(s) },
    ...overrides,
  };
  return { deps, calls, err };
}

describe('bin shim template', () => {
  it('has no placeholder left, no Go launcher and no platform package lookup', () => {
    const { source } = loadShim();
    expect(source).not.toMatch(/\{\{[A-Z_]+\}\}/);
    expect(source).not.toContain('require.resolve');
    expect(source).not.toContain('execSync');
    expect(source).not.toMatch(/\.exe\b/);
  });

  it('runs the bundle with node for every command, start included', () => {
    const { run } = loadShim();
    for (const command of ['status', 'start', 'start --detach']) {
      const { deps, calls } = fakeDeps({ args: command.split(' ') });
      expect(run(deps)).toBe(0);
      expect(calls).toHaveLength(1);
      expect(calls[0]?.bin).toBe('/usr/bin/node');
      expect(calls[0]?.args).toEqual(['/pkg/agent-manager.cjs', ...command.split(' ')]);
      expect(calls[0]?.env['LAUNCHER_BUNDLE_OVERRIDE']).toBe('/pkg/agent-manager.cjs');
      expect(calls[0]?.env['A']).toBe('1');
    }
  });

  it('leaves the environment alone when the override is not injected', () => {
    const { run } = loadShim('false');
    const { deps, calls } = fakeDeps({ env: { A: '1', LAUNCHER_BUNDLE_OVERRIDE: '/other/queue.cjs' } });
    expect(run(deps)).toBe(0);
    expect(calls[0]?.env['LAUNCHER_BUNDLE_OVERRIDE']).toBe('/other/queue.cjs');
  });

  it('replaces a bundle path leaked by a parent CLI with its own when injected', () => {
    const { run } = loadShim();
    const { deps, calls } = fakeDeps({ env: { LAUNCHER_BUNDLE_OVERRIDE: '/other/queue.cjs' } });
    expect(run(deps)).toBe(0);
    expect(calls[0]?.env['LAUNCHER_BUNDLE_OVERRIDE']).toBe('/pkg/agent-manager.cjs');
  });

  it('passes the stdio of the last --cli-* flag and strips the flags', () => {
    const { run } = loadShim();
    const background = fakeDeps({ args: ['status', '--cli-background'] });
    run(background.deps);
    expect(background.calls[0]?.stdio).toBe('ignore');
    expect(background.calls[0]?.args).toEqual(['/pkg/agent-manager.cjs', 'status']);
    const foreground = fakeDeps({ args: ['--cli-background', 'status', '--cli-foreground'] });
    run(foreground.deps);
    expect(foreground.calls[0]?.stdio).toBe('inherit');
    const plain = fakeDeps();
    run(plain.deps);
    expect(plain.calls[0]?.stdio).toBe('inherit');
  });

  it('returns the exit status of the command', () => {
    const { run } = loadShim();
    const { deps } = fakeDeps({
      execFile: () => {
        throw Object.assign(new Error('exit'), { status: 3 });
      },
    });
    expect(run(deps)).toBe(3);
  });

  it('refuses an unsupported host before anything else, naming the supported ones', () => {
    const { run } = loadShim();
    const { deps, calls, err } = fakeDeps({ platform: 'linux', arch: 'arm64', exists: () => false });
    expect(run(deps)).toBe(1);
    expect(calls).toEqual([]);
    expect(err.join('')).toContain('unsupported platform linux-arm64');
    expect(err.join('')).toContain('win32-x64, darwin-arm64, linux-x64');
  });

  it('explains a missing bundle with the reinstall command', () => {
    const { run } = loadShim();
    const { deps, calls, err } = fakeDeps({ exists: () => false });
    expect(run(deps)).toBe(1);
    expect(calls).toEqual([]);
    expect(err.join('')).toContain('/pkg/agent-manager.cjs is missing');
    expect(err.join('')).toContain('npm install -g @wadeck-app/agent-manager-cli');
  });

  it('explains a node that cannot be started', () => {
    const { run } = loadShim();
    const { deps, err } = fakeDeps({
      execFile: () => {
        throw Object.assign(new Error('spawn node ENOENT'), { code: 'ENOENT' });
      },
    });
    expect(run(deps)).toBe(1);
    expect(err.join('')).toContain('ENOENT');
    expect(err.join('')).toContain('check that node is installed and on PATH');
  });
});

describe('generated dist package.json', () => {
  it('the generation script writes the same engines.node as the source package (so the Node floor cannot silently drift or disappear from the published package)', () => {
    const repoRoot = path.resolve(path.dirname(TEMPLATE), '../../../..');
    const script = fs.readFileSync(path.join(repoRoot, 'packages/agent-manager-cli/ci/scripts/generate-dist-package.sh'), 'utf8');
    const source = JSON.parse(fs.readFileSync(path.join(repoRoot, 'packages/agent-manager-cli/package.json'), 'utf8')) as { engines?: { node?: string } };
    // Read as text, not run: the script needs bash, which on a Windows runner can be the WSL one. The shared script writes `${NODE_ENGINE:->=24}`: the default is the floor.
    const written = /"engines": \{\s*"node": "\$\{NODE_ENGINE:-([^}]+)\}"/.exec(script)?.[1];
    expect(source.engines?.node).toBeTruthy();
    expect(written).toBe(source.engines?.node);
  });

  it('the workflow generates the package with the three hosts, the bundle override, the app-module folder, and gates it with verify-dist-package.sh', () => {
    const repoRoot = path.resolve(path.dirname(TEMPLATE), '../../../..');
    const workflow = fs.readFileSync(path.join(repoRoot, '.github/workflows/publish.yml'), 'utf8');
    expect(workflow).toContain('PLATFORMS=win32-x64,darwin-arm64,linux-x64 INJECT_BUNDLE_OVERRIDE=1 bash packages/agent-manager-cli/ci/scripts/generate-dist-package.sh agent-manager:app-module/');
    expect(workflow).toContain('bash packages/agent-manager-cli/ci/scripts/verify-dist-package.sh packages/agent-manager-cli-dist agent-manager');
  });
});
