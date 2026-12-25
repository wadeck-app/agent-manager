import { describe, expect, it } from 'vitest';
import { dialogOpenOf } from './composerText.js';

describe('dialogOpenOf', () => {
  it('is true only for a live session that waits for a dialog', () => {
    expect(dialogOpenOf({ alive: true, status: 'waiting', reason: 'dialog open' })).toBe(true);
    expect(dialogOpenOf({ alive: false, status: 'waiting', reason: 'dialog open' })).toBe(false);
    expect(dialogOpenOf({ alive: true, status: 'busy', reason: 'dialog open' })).toBe(false);
    expect(dialogOpenOf({ alive: true, status: 'waiting', reason: 'permission prompt' })).toBe(false);
    expect(dialogOpenOf({ alive: true, status: 'waiting', reason: '' })).toBe(false);
  });
});
