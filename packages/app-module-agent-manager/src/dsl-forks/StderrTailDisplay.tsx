/**
 * @fork
 * @upstream Preformatted
 * @lacks a monospace scrollable container for stderr output with inline styles for white-space preservation and word breaking, and a data attribute for tool note error rendering
 * @considered CodeBlock, LogPane, Text
 */

import { type ReactNode } from 'react';

export interface StderrTailDisplayProps {
  /** The stderr text content to display */
  stderrTail: string;
}

/**
 * Native host for stderr output display with monospace font, scrolling, and text wrapping.
 * Uses inline styles for precise control of whitespace preservation and line breaking.
 */
export function StderrTailDisplay({ stderrTail }: StderrTailDisplayProps) {
  return <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-am-mono">{stderrTail}</pre>;
}

export interface ToolNoteLinkErrorProps {
  /** The tool note text to display in the error banner */
  children: ReactNode;
}

/**
 * Native wrapper for tool note link errors, maintaining data attribute for test queries.
 */
export function ToolNoteLinkError({ children }: ToolNoteLinkErrorProps) {
  return <div data-tool-link-error="">{children}</div>;
}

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
