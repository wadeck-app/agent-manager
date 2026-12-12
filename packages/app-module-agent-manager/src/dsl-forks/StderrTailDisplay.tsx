/**
 * @fork
 * @upstream Preformatted
 * @lacks a monospace scrollable container for stderr output with inline styles for white-space preservation and word breaking, and a data attribute for tool note error rendering
 * @considered CodeBlock, LogPane, Text
 */


export interface StderrTailDisplayProps {
  /** The stderr text content to display */
  stderrTail: string;
}

const STDERR_CLASS = 'mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-am-mono';

/**
 * Native host for stderr output display with monospace font, scrolling, and text wrapping.
 * Uses inline styles for precise control of whitespace preservation and line breaking.
 */
export function StderrTailDisplay({ stderrTail }: StderrTailDisplayProps) {
  return <pre className={STDERR_CLASS}>{stderrTail}</pre>;
}
