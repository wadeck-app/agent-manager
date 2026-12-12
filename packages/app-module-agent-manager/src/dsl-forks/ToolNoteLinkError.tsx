/**
 * @fork
 * @upstream Preformatted
 * @lacks a monospace scrollable container for stderr output with inline styles for white-space preservation and word breaking, and a data attribute for tool note error rendering
 * @considered CodeBlock, LogPane, Text
 */

import { type ReactNode } from 'react';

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
