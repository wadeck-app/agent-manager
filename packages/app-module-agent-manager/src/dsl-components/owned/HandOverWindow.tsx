import { type GlyphState, type GlyphTarget } from './handOverShapes.js';
import { HandOverGlyph } from '../../dsl-forks/HandOverGlyph.js';

/** Look `window`: the window of the host the session GOES TO (a terminal prompt, or a browser bar) with a small arrow leaving through its corner; the arrow takes the state. */
export function HandOverWindow({ state, target }: { state: GlyphState; target: GlyphTarget }) {
  return <HandOverGlyph state={state} target={target} />;
}
