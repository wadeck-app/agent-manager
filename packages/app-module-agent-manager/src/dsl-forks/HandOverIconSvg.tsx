/**
 * @fork
 * @upstream CustomIcon
 * @lacks a styled SVG icon element that accepts decorative content and size/styling props through className
 * @considered Icon
 */

import type { GlyphState, GlyphTarget } from '../commons/handOverGlyphTypes.js';
import { HandOverWindow } from '../dsl-components/owned/HandOverWindow.js';

export interface HandOverIconSvgProps {
  state: GlyphState;
  target: GlyphTarget;
  className?: string;
}

/** The SVG wrapper for the hand-over icon with optional className for sizing. */
export function HandOverIconSvg({ state, target, className = 'h-4 w-4' }: HandOverIconSvgProps) {
  return (
    <svg
      data-handover-glyph="window"
      data-handover-state={state}
      data-handover-target={target}
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
    >
      <HandOverWindow state={state} target={target} />
    </svg>
  );
}
