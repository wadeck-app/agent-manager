import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_LAUNCH_PREFS, HOST_CHOICES, LAUNCH_STORAGE_KEY, MODEL_OPTIONS, PERMISSION_MODE_OPTIONS, YOLO_WARNING, CODEX_SANDBOX_OPTIONS, TOOL_CHOICES, TOOL_GUARDRAILS_NOTE, selectedTool, choiceHint, cwdProblem, isRiskyMode, launchBody, nameProblem, readLaunchPrefs, saveLaunchPrefs, plausibleModelId } from './launchForm.js';
import { launchModelChoices } from '@wadeck-app/agent-manager-core/models';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('cwdProblem', () => {
  it('accepts Windows drive, UNC and POSIX absolute paths, and an empty text (the button waits instead)', () => {
    // violations-suppress: shared/no-out-of-repo-path a Windows path as the user types it, never read from disk
    for (const ok of ['C:\\Projects\\shop', 'c:/projects/shop', '\\\\server\\share\\shop', '/home/me/shop', '']) {
      expect(cwdProblem(ok)).toBe('');
    }
  });

  it('refuses a relative path with the reason and what to give', () => {
    expect(cwdProblem('shop')).toMatch(/absolute path/);
    expect(cwdProblem('..\\shop')).toMatch(/absolute path/);
    expect(cwdProblem('~/shop')).toMatch(/absolute path/);
  });

  it('refuses control characters and a path over the limit', () => {
    // violations-suppress: shared/no-out-of-repo-path a Windows path as the user types it, never read from disk
    expect(cwdProblem('C:\\a\nb')).toMatch(/single line/);
    // violations-suppress: shared/no-out-of-repo-path a Windows path as the user types it, never read from disk
    expect(cwdProblem(`C:\\${'a'.repeat(1030)}`)).toMatch(/limit is 1024/);
  });
});

describe('nameProblem', () => {
  it('accepts any short single-line name for a Web session, and nothing', () => {
    expect(nameProblem('', 'stream-json')).toBe('');
    expect(nameProblem('Billing fix (urgent)', 'stream-json')).toBe('');
  });

  it('holds a Terminal session name to the shape of an hc terminal name', () => {
    expect(nameProblem('billing-fix_2', 'hc')).toBe('');
    expect(nameProblem('Billing fix', 'hc')).toMatch(/1 to 32 characters/);
    expect(nameProblem('a'.repeat(33), 'hc')).toMatch(/1 to 32 characters/);
    expect(nameProblem('x'.repeat(65), 'stream-json')).toMatch(/limit is 64/);
  });
});

describe('launchBody', () => {
  it('sends only the fields that have a value, trimmed', () => {
    // violations-suppress: shared/no-out-of-repo-path a Windows path as the user types it, never read from disk
    expect(launchBody({ hostKind: 'stream-json', cwd: '  C:\\shop ', model: '', permissionMode: '', name: ' ' })).toEqual({ hostKind: 'stream-json', cwd: 'C:\\shop' });
    expect(launchBody({ hostKind: 'hc', cwd: '/shop', model: 'haiku', permissionMode: 'plan', name: 'fix' })).toEqual({ hostKind: 'hc', cwd: '/shop', model: 'haiku', permissionMode: 'plan', name: 'fix' });
  });
});


describe('remembered choices', () => {
  it('start with the defaults, keep what was saved, and survive a reload', () => {
    expect(readLaunchPrefs()).toEqual({ prefs: DEFAULT_LAUNCH_PREFS, problem: '' });
    expect(saveLaunchPrefs({ hostKind: 'hc', model: 'haiku', permissionMode: 'plan' })).toBe('');
    expect(JSON.parse(window.localStorage.getItem(LAUNCH_STORAGE_KEY) ?? '{}')).toEqual({ hostKind: 'hc', model: 'haiku', permissionMode: 'plan' });
    expect(readLaunchPrefs()).toEqual({ prefs: { hostKind: 'hc', model: 'haiku', permissionMode: 'plan' }, problem: '' });
  });

  it('replaces a field it does not know, and corrupt storage, by the default AND says so, instead of breaking the dialog', () => {
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify({ hostKind: 'carrier-pigeon', model: 'haiku', permissionMode: 'bypass-everything' }));
    const unknown = readLaunchPrefs();
    expect(unknown.prefs).toEqual({ hostKind: 'stream-json', model: 'haiku', permissionMode: '' });
    expect(unknown.problem).toContain('hostKind');
    expect(unknown.problem).toContain('permissionMode');
    expect(unknown.problem).toContain(LAUNCH_STORAGE_KEY);
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, '{not json');
    const corrupt = readLaunchPrefs();
    expect(corrupt.prefs).toEqual(DEFAULT_LAUNCH_PREFS);
    expect(corrupt.problem).toContain(LAUNCH_STORAGE_KEY);
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, '[1]');
    expect(readLaunchPrefs().problem).toContain('not an object');
  });

  it('a storage that cannot be read is said with the fix, never "nothing saved"', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const read = readLaunchPrefs();
    expect(read.prefs).toEqual(DEFAULT_LAUNCH_PREFS);
    expect(read.problem).toContain('denied');
    expect(read.problem).toContain('Allow site data');
  });

  it('a storage that refuses the save returns the reason and the fix', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const problem = saveLaunchPrefs(DEFAULT_LAUNCH_PREFS);
    expect(problem).toContain('quota');
    expect(problem).toContain('Allow site data');
  });
});

describe('the Background session choice (X2)', () => {
  it('is the third choice, with an honest one-line description', () => {
    expect(HOST_CHOICES.map((choice) => choice.id)).toEqual(['stream-json', 'hc', 'bg']);
    const bg = HOST_CHOICES[2]!;
    expect(bg).toMatchObject({ label: 'Background session', tag: 'X2' });
    expect(bg.description).toBe('Survives the daemon, you can attach in a terminal, permissions are answered in the terminal, replies arrive as peer messages.');
  });

  it('refuses a name that would read as an option of claude, and keeps the 64 characters limit', () => {
    expect(nameProblem('-rf', 'bg')).toMatch(/must not start with "-"/);
    expect(nameProblem('Billing fix', 'bg')).toBe('');
    expect(nameProblem('x'.repeat(65), 'bg')).toMatch(/limit is 64/);
    // The same text is fine for a Web session.
    expect(nameProblem('-rf', 'stream-json')).toBe('');
  });

  it('is remembered, and sent as hostKind bg', () => {
    saveLaunchPrefs({ hostKind: 'bg', model: '', permissionMode: '' });
    expect(readLaunchPrefs().prefs.hostKind).toBe('bg');
    expect(launchBody({ hostKind: 'bg', cwd: '/shop', model: 'haiku', permissionMode: '', name: '' })).toEqual({ hostKind: 'bg', cwd: '/shop', model: 'haiku' });
  });
});

describe('a remembered older model id (#200)', () => {
  it('a plausible id outside the static options is kept (pending), without a problem; an implausible one is replaced AND said', () => {
    const id = 'us.anthropic.claude-haiku-4-5-20251001-v1:0';
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify({ hostKind: 'hc', model: id, permissionMode: '' }));
    expect(readLaunchPrefs()).toEqual({ prefs: { hostKind: 'hc', model: id, permissionMode: '' }, problem: '' });
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify({ hostKind: 'hc', model: 'a b; rm', permissionMode: '' }));
    const bad = readLaunchPrefs();
    expect(bad.prefs.model).toBe('');
    expect(bad.problem).toContain('model');
  });

  it('plausibleModelId: strict charset and length', () => {
    expect(plausibleModelId('claude-haiku-4-5@20251001')).toBe(true);
    expect(plausibleModelId('')).toBe(false);
    expect(plausibleModelId('a b')).toBe(false);
    expect(plausibleModelId('-x')).toBe(false);
    expect(plausibleModelId(42)).toBe(false);
  });
});

describe('the model choices (D57)', () => {
  it('are Default, the latest aliases and the 5.x versions of the core table, each with a hint; the default stays first', () => {
    const values = MODEL_OPTIONS.map((option) => option.value);
    expect(values).toEqual(['', ...launchModelChoices().map((choice) => choice.value)]);
    expect(values).toEqual(expect.arrayContaining(['haiku', 'sonnet', 'opus', 'claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5']));
    expect(MODEL_OPTIONS[0]?.label).toBe('Default (Claude Code decides)');
    for (const option of MODEL_OPTIONS) {
      expect(option.hint, option.value).toBeTruthy();
    }
    expect(choiceHint(MODEL_OPTIONS, 'claude-sonnet-5-5')).toContain('claude-sonnet-5-5');
    expect(choiceHint(MODEL_OPTIONS, 'not-offered')).toBe('');
  });

  it('remembers a version and puts it in the launch body as the exact id', () => {
    expect(saveLaunchPrefs({ hostKind: 'hc', model: 'claude-haiku-5-5', permissionMode: '' })).toBe('');
    expect(readLaunchPrefs()).toEqual({ prefs: { hostKind: 'hc', model: 'claude-haiku-5-5', permissionMode: '' }, problem: '' });
    expect(launchBody({ hostKind: 'hc', cwd: '/shop', model: 'claude-haiku-5-5', permissionMode: '', name: '' })).toEqual({ hostKind: 'hc', cwd: '/shop', model: 'claude-haiku-5-5' });
  });
});

describe('YOLO (bypassPermissions, #192)', () => {
  it('is offered in the permission modes, flagged risky, with the explicit warning', () => {
    const yolo = PERMISSION_MODE_OPTIONS.find((option) => option.value === 'bypassPermissions');
    expect(yolo?.label).toMatch(/YOLO/);
    expect(yolo?.risky).toBe(true);
    expect(PERMISSION_MODE_OPTIONS.filter((option) => option.risky === true)).toHaveLength(1);
    expect(YOLO_WARNING).toMatch(/every tool runs without asking/i);
    expect(YOLO_WARNING).toMatch(/guardrails plugin/i);
    expect(YOLO_WARNING).toMatch(/only/i);
    expect(isRiskyMode('bypassPermissions')).toBe(true);
    expect(isRiskyMode('plan')).toBe(false);
  });

  it('is never remembered: the next dialog starts on the default, without a complaint', () => {
    expect(saveLaunchPrefs({ hostKind: 'stream-json', model: 'haiku', permissionMode: 'bypassPermissions' })).toBe('');
    expect(JSON.parse(window.localStorage.getItem(LAUNCH_STORAGE_KEY) ?? '{}')).toEqual({ hostKind: 'stream-json', model: 'haiku', permissionMode: '' });
  });

  it('a stored YOLO (written by hand) is replaced by the default AND said', () => {
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify({ hostKind: 'stream-json', model: '', permissionMode: 'bypassPermissions' }));
    const read = readLaunchPrefs();
    expect(read.prefs.permissionMode).toBe('');
    expect(read.problem).toContain('bypassPermissions');
  });
});

describe('the Tool choice of the Terminal host (#189)', () => {
  it('offers Claude Code, OpenCode and Codex, and the sandbox modes of Codex mirror the allow-list of the daemon (never full access)', () => {
    expect(TOOL_CHOICES.map((choice) => choice.id)).toEqual(['claude', 'opencode', 'codex']);
    expect(CODEX_SANDBOX_OPTIONS.map((option) => option.value)).toEqual(['', 'read-only', 'workspace-write']);
    expect(CODEX_SANDBOX_OPTIONS.some((option) => /danger|bypass|never/i.test(option.value))).toBe(false);
    expect(TOOL_GUARDRAILS_NOTE).toMatch(/not covered by the Claude guardrails plugin/i);
  });

  it('is sent as `tool` only with the Terminal host and only for another tool; Claude Code sends no tool field', () => {
    expect(launchBody({ hostKind: 'hc', tool: 'codex', cwd: '/s', model: 'gpt-5.1', permissionMode: 'read-only', name: '' })).toEqual({ hostKind: 'hc', tool: 'codex', cwd: '/s', model: 'gpt-5.1', permissionMode: 'read-only' });
    expect(launchBody({ hostKind: 'hc', tool: 'claude', cwd: '/s', model: '', permissionMode: '', name: '' })).toEqual({ hostKind: 'hc', cwd: '/s' });
    // A tool left over from an earlier choice never rides on another host.
    expect(launchBody({ hostKind: 'stream-json', tool: 'codex', cwd: '/s', model: '', permissionMode: '', name: '' })).toEqual({ hostKind: 'stream-json', cwd: '/s' });
  });

  it('is remembered without the Claude-only model and mode, and restored; an unknown stored tool is replaced AND said', () => {
    expect(saveLaunchPrefs({ hostKind: 'hc', tool: 'opencode', model: 'anthropic/claude-sonnet-5-5', permissionMode: '' })).toBe('');
    expect(JSON.parse(window.localStorage.getItem(LAUNCH_STORAGE_KEY) ?? '{}')).toEqual({ hostKind: 'hc', tool: 'opencode', model: '', permissionMode: '' });
    expect(readLaunchPrefs()).toEqual({ prefs: { hostKind: 'hc', tool: 'opencode', model: '', permissionMode: '' }, problem: '' });
    window.localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify({ hostKind: 'hc', tool: 'gemini', model: '', permissionMode: '' }));
    const stored = readLaunchPrefs();
    expect(stored.prefs.tool).toBeUndefined();
    expect(stored.problem).toContain('tool');
  });

  it('knows which choices apply: the tool applies to the Terminal host only', () => {
    expect(selectedTool({ hostKind: 'hc', tool: 'codex', model: '', permissionMode: '' })).toBe('codex');
    expect(selectedTool({ hostKind: 'bg', tool: 'codex', model: '', permissionMode: '' })).toBe('claude');
    expect(selectedTool({ hostKind: 'hc', model: '', permissionMode: '' })).toBe('claude');
  });
});
