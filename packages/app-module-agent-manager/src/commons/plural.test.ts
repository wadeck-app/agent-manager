import { describe, expect, it } from 'vitest';
import { plural } from './plural.js';

describe('plural', () => {
  it('one, many with the default s, and an irregular plural', () => {
    expect(plural(1, 'file')).toBe('1 file');
    expect(plural(0, 'file')).toBe('0 files');
    expect(plural(2, 'match', 'matches')).toBe('2 matches');
    expect(plural(1, 'dead session is', 'dead sessions are')).toBe('1 dead session is');
  });
});
