import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_LAUNCH_PREFS, HOST_CHOICES, LAUNCH_STORAGE_KEY, cwdProblem, launchBody, nameProblem, readLaunchPrefs, saveLaunchPrefs } from './launchForm.js';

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
