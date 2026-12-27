import { describe, expect, it } from 'vitest';
import { LaunchError } from '../errors.js';
import { LAUNCH_TOOLS, assertToolArgv, buildToolCommand, parseTool, toolPermissionModes } from './toolArgs.js';

function refusal(run: () => unknown): LaunchError {
  try {
    run();
  } catch (error) {
    if (error instanceof LaunchError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected a LaunchError, nothing was thrown');
}

describe('parseTool', () => {
  it('accepts the three values of the enum', () => {
    expect(LAUNCH_TOOLS).toEqual(['claude', 'opencode', 'codex']);
    expect(parseTool('opencode')).toBe('opencode');
    expect(parseTool('codex')).toBe('codex');
    expect(parseTool('claude')).toBe('claude');
  });

  it('refuses a program path, a flag, a case variant and a non-string, with the list of values', () => {
    for (const value of [['C:', 'tools', 'evil.exe'].join('\\'),'/usr/bin/codex', '--help', 'Codex', 'codex ', '', 7, null, undefined]) {
      const error = refusal(() => parseTool(value));
      expect(error.code).toBe('invalid-tool');
      expect(error.fix).toContain('claude, opencode, codex');
    }
  });
});

describe('buildToolCommand', () => {
  it('opencode: program name from the enum, model as provider/model, prompt as --prompt=text', () => {
    expect(buildToolCommand('opencode', {})).toEqual({ program: 'opencode', args: [] });
    expect(buildToolCommand('opencode', { model: 'anthropic/claude-sonnet-5-5', prompt: 'say hi' })).toEqual({
      program: 'opencode',
      args: ['-m', 'anthropic/claude-sonnet-5-5', '--prompt=say hi'],
    });
  });

  it('codex: the sandbox modes that ask, and the prompt after -- so that a text starting with a dash stays a text', () => {
    expect(buildToolCommand('codex', { model: 'gpt-5.1', permissionMode: 'workspace-write', prompt: '-rf is not a flag' })).toEqual({
      program: 'codex',
      args: ['-m', 'gpt-5.1', '-s', 'workspace-write', '-a', 'on-request', '--', '-rf is not a flag'],
    });
    expect(buildToolCommand('codex', { permissionMode: 'read-only' }).args).toEqual(['-s', 'read-only', '-a', 'on-request']);
  });

  it('never offers a bypass: the permission modes of each tool are a fixed list without danger-full-access, --auto or bypass', () => {
    expect(toolPermissionModes('codex')).toEqual(['read-only', 'workspace-write']);
    expect(toolPermissionModes('opencode')).toEqual([]);
    const offered = [...toolPermissionModes('codex'), ...toolPermissionModes('opencode')].join(' ');
    expect(offered).not.toMatch(/danger|bypass|auto|never|yolo/i);
  });

  it('refuses a bypass permission mode with the allowed values in the fix', () => {
    for (const mode of ['danger-full-access', 'bypassPermissions', '--dangerously-bypass-approvals-and-sandbox', 'never', 'auto']) {
      const error = refusal(() => buildToolCommand('codex', { permissionMode: mode }));
      expect(error.code).toBe('invalid-permission-mode');
      expect(error.fix).toContain('read-only, workspace-write');
    }
  });

  it('opencode has no permission mode: any value is refused and says where OpenCode is configured', () => {
    const error = refusal(() => buildToolCommand('opencode', { permissionMode: 'auto' }));
    expect(error.code).toBe('invalid-permission-mode');
    expect(error.reason).toContain('OpenCode');
    expect(error.fix).toContain('opencode.json');
  });

  it('refuses an option the tool does not have (unknown option = refusal with a message)', () => {
    const error = refusal(() => buildToolCommand('codex', { model: 'gpt-5.1', ...{ yolo: true } } as never));
    expect(error.code).toBe('unknown-tool-option');
    expect(error.reason).toContain('yolo');
  });

  it('refuses a model that is a flag, a path or has a space; the shape differs per tool', () => {
    expect(refusal(() => buildToolCommand('opencode', { model: '--auto' })).code).toBe('invalid-model');
    expect(refusal(() => buildToolCommand('opencode', { model: 'gpt-5.1' })).code).toBe('invalid-model');
    expect(refusal(() => buildToolCommand('codex', { model: 'a b' })).code).toBe('invalid-model');
    expect(refusal(() => buildToolCommand('codex', { model: '-s' })).code).toBe('invalid-model');
  });

  it('refuses a prompt that is not a single line of bounded size', () => {
    expect(refusal(() => buildToolCommand('codex', { prompt: 'a\nb' })).code).toBe('invalid-prompt');
    expect(refusal(() => buildToolCommand('codex', { prompt: 'x'.repeat(4097) })).code).toBe('invalid-prompt');
    expect(refusal(() => buildToolCommand('codex', { prompt: '' })).code).toBe('invalid-prompt');
  });

  it('claude is not built here (its builders are the stream-json and hc ones)', () => {
    expect(refusal(() => buildToolCommand('claude', {})).code).toBe('invalid-tool');
  });
});

describe('assertToolArgv (the last check before hc run, whoever built the array)', () => {
  it('accepts what buildToolCommand builds', () => {
    for (const [tool, options] of [
      ['opencode', { model: 'a/b', prompt: 'hi' }],
      ['codex', { model: 'gpt-5.1', permissionMode: 'read-only', prompt: 'hi' }],
    ] as const) {
      expect(() => assertToolArgv(tool, buildToolCommand(tool, options).args)).not.toThrow();
    }
  });

  it('refuses every bypass flag of the research file, in each spelling', () => {
    const refused: [Parameters<typeof assertToolArgv>[0], string[]][] = [
      ['opencode', ['--auto']],
      ['opencode', ['--auto=true']],
      ['codex', ['--dangerously-bypass-approvals-and-sandbox']],
      ['codex', ['--yolo']],
      ['codex', ['-s', 'danger-full-access']],
      ['codex', ['--sandbox=danger-full-access']],
      ['codex', ['-a', 'never']],
      ['codex', ['--ask-for-approval', 'never']],
      ['codex', ['--trust']],
      ['codex', ['-c', 'sandbox_mode="danger-full-access"']],
      ['codex', ['-p', 'other']],
      ['opencode', ['--port', '1']],
      ['codex', ['--force']],
      ['opencode', ['-f']],
    ];
    for (const [tool, args] of refused) {
      const error = refusal(() => assertToolArgv(tool, args));
      expect(['unknown-tool-option', 'invalid-permission-mode', 'force-refused']).toContain(error.code);
      expect(error.fix.length).toBeGreaterThan(10);
    }
  });

  it('refuses a flag without value, a value that is a flag, a control character', () => {
    expect(refusal(() => assertToolArgv('codex', ['-m'])).code).toBe('invalid-model');
    expect(refusal(() => assertToolArgv('codex', ['-m', '--auto'])).code).toBe('invalid-model');
    expect(refusal(() => assertToolArgv('codex', ['--', 'a\0b'])).code).toBe('invalid-prompt');
  });

  it('refuses a positional that is not after --, for codex (it would be read as a prompt or a subcommand)', () => {
    expect(refusal(() => assertToolArgv('codex', ['exec'])).code).toBe('unknown-tool-option');
    expect(refusal(() => assertToolArgv('opencode', ['run'])).code).toBe('unknown-tool-option');
  });
});
