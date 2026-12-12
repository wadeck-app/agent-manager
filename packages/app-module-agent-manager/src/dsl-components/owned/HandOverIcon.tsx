import type { GlyphState, GlyphTarget } from './handOverShapes.js';
import { HandOverIconSvg } from '../../dsl-forks/HandOverIconSvg.js';

export type { GlyphState, GlyphTarget };

export interface HandOverIconProps {
  state: GlyphState;
  /** The host the session goes to. */
  target: GlyphTarget;
  className?: string;
}

/*
 * The icon of the hand-over button, on a 24 x 24 grid in the current colour: the window of the host the session goes TO (look A of the former A/B question, settled by
 * the user). It is not a pair of arrows (the user found they make no sense). The state is said by a PART of the glyph only (filled, dotted, a small tone), never by a pill
 * or a word (a hand-over is a possible action, not an alert; the words are the tooltip and the accessible name).
 */

/** The icon of the hand-over button, 16 px by default. Decorative: the button carries the name. */
export function HandOverIcon({ state, target, className }: HandOverIconProps) {
  return <HandOverIconSvg state={state} target={target} className={className} />;
}
