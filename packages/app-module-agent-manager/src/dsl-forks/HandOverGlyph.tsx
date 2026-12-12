/**
 * @fork
 * @upstream StatusGlyph
 * @lacks an SVG glyph (24x24 grid, 2px stroke) that represents a window state indicator with directional arrow and optional fill/dash pattern
 * @considered Icon
 */

import type { GlyphState, GlyphTarget } from '../commons/handOverGlyphTypes.js';

const FRAME = 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6';

export interface HandOverGlyphProps {
  state: GlyphState;
  target: GlyphTarget;
}

export function HandOverGlyph({ state, target }: HandOverGlyphProps) {
  const BASE = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const WIDTH = 2;

  return (
    <>
      <g {...BASE} strokeWidth={WIDTH}>
        <path d={FRAME} />
        {target === 'hc' ? <path d="m6.5 12.5 2.5 2.5-2.5 2.5M11 18h2.5" strokeWidth="1.8" /> : <path d="M3 11h8" strokeWidth="1.8" />}
      </g>
      <g {...BASE} strokeWidth={WIDTH} className={state === 'busy' ? 'text-hue-orange' : ''} opacity={state === 'unknown' ? 0.7 : 1}>
        <path d="M15 3h6v6" fill={state === 'busy' ? 'currentColor' : 'none'} />
        <path d="M13 11 21 3" {...(state === 'unknown' ? { strokeDasharray: '0.1 3.4' } : {})} />
      </g>
    </>
  );
}
