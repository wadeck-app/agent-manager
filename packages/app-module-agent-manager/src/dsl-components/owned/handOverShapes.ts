/*
 * The shared numbers of the hand-over icon (see HandOverIcon.tsx): a 24 x 24 grid, a 2 px round stroke in the current colour.
 */

export type { GlyphState, GlyphTarget } from '../../commons/handOverGlyphTypes.js';

export const BASE = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const WIDTH = 2;
