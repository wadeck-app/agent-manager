/**
 * Type definitions for the hand-over glyph icon.
 * Extracted from dsl-components/owned/handOverShapes.ts so forks can use them without circular dependencies.
 */

/** What the icon says about the session: nothing runs (free), something runs (busy: a hand-over interrupts it), agent-manager cannot tell (unknown). */
export type GlyphState = 'free' | 'busy' | 'unknown';

/** The host the session goes TO: the Terminal (an hc herdr-core terminal) or the Web (a child owned by the daemon, `stream-json`). */
export type GlyphTarget = 'hc' | 'stream-json';
