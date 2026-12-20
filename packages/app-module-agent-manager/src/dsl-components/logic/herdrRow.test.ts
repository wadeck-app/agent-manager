import { describe, expect, it } from 'vitest';
import { rowLookVars } from '@/commons/rowLookVars.js';
import { DEFAULT_ROW_LOOK } from './rowLook.js';
import { herdrLight, herdrLook, herdrTint, stateRing, stateTint } from './herdrRow.js';

describe('the Herdr light of a state', () => {
  it('finished and unseen is a blue dot, working a spinner, needs you a red pill with words, idle a grey ring', () => {
    expect(herdrLight('done')).toEqual({ kind: 'dot', label: 'Finished, not seen yet' });
    expect(herdrLight('working')).toEqual({ kind: 'spinner', label: 'Working' });
    expect(herdrLight('needs-you')).toEqual({ kind: 'pill', label: 'Needs you' });
    expect(herdrLight('idle')).toEqual({ kind: 'ring', label: 'Idle' });
  });

  it('a state Herdr has no light for keeps the icon of the page (never an invented light)', () => {
    expect(herdrLight('other')).toEqual({ kind: 'icon', label: 'Other' });
    expect(herdrLight('ended')).toEqual({ kind: 'icon', label: 'Ended' });
  });
});

describe('the state tint', () => {
  it('red for needs you, blue for finished and unseen, orange for a flag, nothing for the quiet states; needs you wins over flagged over unseen (the order of the Herdr WAgents mod)', () => {
    expect(stateTint('needs-you', false)).toContain('--am-herdr-needs-bg');
    expect(stateTint('done', false)).toContain('--am-herdr-unseen-bg');
    expect(stateTint('idle', true)).toContain('bg-[color:var(--am-herdr-flag-bg)]');
    expect(stateTint('working', true)).toContain('bg-[color:var(--am-herdr-flag-bg)]');
    expect(stateTint('idle', false, true)).toContain('--am-herdr-unseen-bg');
    expect(stateTint('working', false, true)).toBeUndefined();
    expect(stateTint('needs-you', true)).toContain('--am-herdr-needs-bg');
    expect(stateTint('done', true)).toContain('bg-[color:var(--am-herdr-flag-bg)]');
    for (const state of ['idle', 'working', 'other', 'ended'] as const) {
      expect(stateTint(state, false)).toBeUndefined();
    }
  });
});

describe('the muted text on a tinted or hovered row (console contrast warnings 4.12, 4.46)', () => {
  const DARKER_MUTED = '[--color-muted:var(--am-muted-on-tint)]';

  it('every state tint, and the hover of a row without tint, darken the muted token below them so the ghost "Actions of" button keeps 4.5:1', () => {
    expect(stateTint('needs-you', false)).toContain(DARKER_MUTED);
    expect(stateTint('done', false)).toContain(DARKER_MUTED);
    expect(stateTint('idle', true)).toContain(DARKER_MUTED);
    expect(herdrLook('idle', false, false).idle).toContain(`hover:${DARKER_MUTED}`);
  });

  it('the row wrapper defines the darker muted token as a mix of 50 % content (measured: 4.66 on the red tint, 5.46 on the blue one)', () => {
    expect(rowLookVars(DEFAULT_ROW_LOOK)['--am-muted-on-tint']).toBe('color-mix(in srgb, var(--color-muted) 50%, var(--color-content))');
  });
});

describe('the Herdr tint', () => {
  it('a row that is not open has the tint of its state', () => {
    expect(herdrTint('needs-you', false)).toContain('--am-herdr-needs-bg');
    expect(herdrTint('done', false)).toContain('--am-herdr-unseen-bg');
    expect(herdrTint('idle', false, true)).toContain('bg-[color:var(--am-herdr-flag-bg)]');
    expect(herdrTint('idle', false)).toBeUndefined();
    expect(herdrTint('working', false)).toBeUndefined();
  });

  it('the open row is a gold outline with a gold gradient, whatever its state, and keeps its state tint under it', () => {
    for (const state of ['needs-you', 'done', 'idle'] as const) {
      const look = herdrTint(state, true);
      expect(look).toContain('--am-herdr-active-edge');
      expect(look).toContain('--am-herdr-active-bg');
    }
    expect(herdrTint('needs-you', true)).toContain('--am-herdr-needs-bg');
    expect(herdrTint('idle', true, true)).toContain('bg-[color:var(--am-herdr-flag-bg)]');
  });
});

describe('stateRing (Q36)', () => {
  it('outlines the state tints with their hue, and has nothing for a row without a tint', () => {
    expect(stateRing('needs-you', false)).toContain('--am-herdr-needs-ring');
    expect(stateRing('working', true)).toContain('--am-herdr-flag-ring');
    expect(stateRing('done', false)).toContain('--am-herdr-unseen-ring');
    expect(stateRing('idle', false, true)).toContain('--am-herdr-unseen-ring');
    expect(stateRing('idle', false)).toBeUndefined();
  });
});
