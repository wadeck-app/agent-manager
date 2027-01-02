import { afterEach, describe, expect, it, vi } from 'vitest';
import { MODE_STORAGE_KEY, readSavedMode, resolveMode, saveMode } from './mode.js';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('the saved listing mode', () => {
  it('nothing saved is not a problem', () => {
    expect(readSavedMode()).toEqual({ mode: undefined, problem: '' });
  });

  it('a saved mode is read back, and save reports no problem', () => {
    expect(saveMode('inbox')).toBe('');
    expect(readSavedMode()).toEqual({ mode: 'inbox', problem: '' });
  });

  it('a stored value that is not a mode gives no mode AND a sentence with the key and the value', () => {
    window.localStorage.setItem(MODE_STORAGE_KEY, 'carousel');
    const read = readSavedMode();
    expect(read.mode).toBeUndefined();
    expect(read.problem).toContain(MODE_STORAGE_KEY);
    expect(read.problem).toContain('"carousel"');
  });

  it('a storage that cannot be read is said, never "nothing saved"', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const read = readSavedMode();
    expect(read.mode).toBeUndefined();
    expect(read.problem).toContain('denied');
    expect(read.problem).toContain('Allow site data');
  });

  it('a storage that refuses the save returns a sentence with the reason and the fix', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const problem = saveMode('inbox');
    expect(problem).toContain('quota');
    expect(problem).toContain('Allow site data');
  });

  it('resolveMode still prefers the address, then the saved mode', () => {
    expect(resolveMode('inbox', 'groups').mode).toBe('inbox');
    expect(resolveMode(null, 'groups').mode).toBe('groups');
  });
});
