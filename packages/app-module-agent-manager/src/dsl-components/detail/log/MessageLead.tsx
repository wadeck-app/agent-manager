import type { ReactNode } from 'react';
import type { MessageStyle } from './chatLayouts.js';

/** The column before the text of a message, in the layouts that have one (the terminal: a text glyph for the sender). */
export function MessageLead({ style }: { style: MessageStyle }): ReactNode {
  if (style.lead !== 'prefix') {
    return null;
  }
  // @formatter:off
  // Note: Styled prefix glyph (span) left as native markup:
  // - dsl-ui Text component cannot be hidden from screen readers (no aria-hidden support)
  // - Layout-specific tone coloring (text-primary, text-hue-purple) is structural styling
  // - This is a small decorative element specific to terminal layout
  return (
    <span aria-hidden="true" className={`w-3 shrink-0 select-none text-center font-mono ${style.leadClass}`}>
      {style.prefix}
    </span>
  );
  // @formatter:on
}
