import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_MARK_PREFS, LOG_MARKS_STORAGE_KEY, MARK_COLORS, MARK_KINDS, MARK_LOOK, parseMarkPrefs, readMarkPrefs, saveMarkPrefs } from './logMarkPrefs.js';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('the defaults: your messages and the errors are shown, nothing else', () => {
  it('four kinds, two shown', () => {
    expect(MARK_KINDS).toEqual(['user', 'reply', 'error', 'compaction']);
    expect(MARK_KINDS.filter((kind) => DEFAULT_MARK_PREFS[kind].show)).toEqual(['user', 'error']);
  });

  it('every colour has its classes written in full (tokens only, no raw palette class)', () => {
    for (const color of MARK_COLORS) {
      expect(MARK_LOOK[color].bar).toMatch(/^bg-(primary|hue-[a-z]+)$/);
    }
    expect(MARK_COLORS).toHaveLength(8);
  });
});

describe('parseMarkPrefs: strict, never a silent fallback', () => {
  it('nothing stored is the defaults and no problem', () => {
    expect(parseMarkPrefs(null)).toEqual({ prefs: DEFAULT_MARK_PREFS, problems: [] });
  });

  it('keeps valid values and fills a missing kind with its default', () => {
    const { prefs, problems } = parseMarkPrefs(JSON.stringify({ reply: { show: true, color: 'green' } }));
    expect(problems).toEqual([]);
    expect(prefs.reply).toEqual({ show: true, color: 'green' });
    expect(prefs.user).toEqual(DEFAULT_MARK_PREFS.user);
  });

  it('an invalid colour or flag resets THAT field and says which, with what was expected', () => {
    const { prefs, problems } = parseMarkPrefs(JSON.stringify({ user: { show: 'yes', color: 'magenta' }, error: { show: false } }));
    expect(prefs.user).toEqual(DEFAULT_MARK_PREFS.user);
    expect(prefs.error).toEqual({ show: false, color: DEFAULT_MARK_PREFS.error.color });
    expect(problems).toHaveLength(2);
    expect(problems.join('|')).toContain('"user.color" is "magenta", expected one of');
    expect(problems.join('|')).toContain('"user.show" is "yes", expected true or false');
  });

  it('an unknown kind is reported, not ignored', () => {
    expect(parseMarkPrefs(JSON.stringify({ blocked: { show: true, color: 'red' } })).problems).toEqual(['"blocked" is not a kind of mark']);
  });

  it('text that is not JSON, or not an object, gives the defaults and a problem', () => {
    expect(parseMarkPrefs('{nope').prefs).toEqual(DEFAULT_MARK_PREFS);
    expect(parseMarkPrefs('{nope').problems[0]).toContain('not JSON');
    expect(parseMarkPrefs('[]').problems).toEqual(['the stored value is not an object']);
  });
});

describe('storage', () => {
  it('saves under agent-manager.log-marks.v1 and reads it back', () => {
    const prefs = { ...DEFAULT_MARK_PREFS, compaction: { show: true, color: 'cyan' as const } };
    expect(saveMarkPrefs(prefs)).toBeUndefined();
    expect(LOG_MARKS_STORAGE_KEY).toBe('agent-manager.log-marks.v1');
    expect(window.localStorage.getItem(LOG_MARKS_STORAGE_KEY)).not.toBeNull();
    expect(readMarkPrefs()).toEqual({ prefs, problems: [] });
  });

  it('a storage that refuses is a sentence, not silence', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(saveMarkPrefs(DEFAULT_MARK_PREFS)).toContain('could not be saved');
  });
});
