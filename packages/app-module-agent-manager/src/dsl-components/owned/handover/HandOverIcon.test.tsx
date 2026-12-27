import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HandOverIcon } from './HandOverIcon.js';
import type { GlyphState, GlyphTarget } from './handOverShapes.js';

const STATES: readonly GlyphState[] = ['free', 'busy', 'unknown'];
const TARGETS: readonly GlyphTarget[] = ['hc', 'stream-json'];

function drawn(state: GlyphState, target: GlyphTarget): SVGElement {
  const { container } = render(<HandOverIcon state={state} target={target} />);
  return container.querySelector('svg') as SVGElement;
}

describe('the hand-over icon (the destination window, the only look)', () => {
  it('is decorative, on a 24 grid, with three different drawings for free, busy and unknown (for both destinations)', () => {
    for (const target of TARGETS) {
      const html = STATES.map((state) => {
        const svg = drawn(state, target);
        expect(svg).toHaveAttribute('aria-hidden', 'true');
        expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
        expect(svg).toHaveAttribute('data-handover-state', state);
        expect(svg).toHaveAttribute('data-handover-target', target);
        return svg.innerHTML;
      });
      expect(new Set(html).size, `to ${target}`).toBe(3);
    }
  });

  it('has no mask or id (the icon is drawn several times in a page) and no text', () => {
    for (const state of STATES) {
      const svg = drawn(state, 'hc');
      expect(svg.querySelector('mask, [id], text')).toBeNull();
      expect(svg.textContent).toBe('');
    }
  });

  it('draws the destination host (a terminal prompt to the Terminal, a browser bar to the Web)', () => {
    const toTerminal = drawn('free', 'hc').innerHTML;
    const toWeb = drawn('free', 'stream-json').innerHTML;
    expect(toTerminal).not.toBe(toWeb);
    expect(toTerminal).toContain('m6.5 12.5 2.5 2.5-2.5 2.5');
    expect(toWeb).not.toContain('m6.5 12.5 2.5 2.5-2.5 2.5');
  });

  it('only a small part may take a tone: the arrow of the busy state, and nothing else', () => {
    for (const state of STATES) {
      expect(drawn(state, 'hc').querySelectorAll('[class*="text-"]').length, state).toBe(state === 'busy' ? 1 : 0);
    }
  });
});
