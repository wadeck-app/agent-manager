/**
 * @fork
 * @upstream Preformatted
 * @lacks a monospace scrollable container for stderr output with inline styles for white-space preservation and word breaking, and a data attribute for tool note error rendering
 * @considered CodeBlock, LogPane, Text
 */

import { type ReactNode } from 'react';

export interface ToolNoteTextProps {
  /** The tool note text to display */
  children: ReactNode;
}

/**
 * Native wrapper for tool note plain text display with custom styling.
 */
export function ToolNoteText({ children }: ToolNoteTextProps) {
  return (
    <p data-tool-note="" className="text-xs text-muted">
      {children}
    </p>
  );
}
