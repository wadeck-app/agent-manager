/**
 * @fork
 * @upstream CustomIcon
 * @lacks a styled SVG icon element that accepts decorative content and size/styling props through className
 * @considered Icon
 */

import type { GlyphState, GlyphTarget } from '../commons/handOverGlyphTypes.js';
import { HandOverGlyph } from './HandOverGlyph.js';

export interface HandOverIconSvgProps {
  state: GlyphState;
  target: GlyphTarget;
  className?: string;
}

/** The SVG wrapper for the hand-over icon with optional className for sizing. */
export function HandOverIconSvg({ state, target, className = 'h-4 w-4' }: HandOverIconSvgProps) {
  return (
    // violations-suppress: react/no-inline-svg the hand-over glyph is a drawing of this module that dsl-ui has no icon for, see the @fork block above
    <svg
      data-handover-glyph="window"
      data-handover-state={state}
      data-handover-target={target}
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
    >
      <HandOverGlyph state={state} target={target} />
    </svg>
  );
}
