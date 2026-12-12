import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream TreeRowStatusLine
 * @lacks a styled tree item that wraps loading, empty, truncated, and failed status lines with depth-based indent; VerticalStack does not support a li role='none' wrapper and inline depth styling
 * @considered VerticalStack
 */

interface TreeRowStatusLineProps {
  depth: number;
  children: ReactNode;
}

export function TreeRowStatusLine({ depth, children }: TreeRowStatusLineProps) {
  const indent = { paddingLeft: `calc(${depth} * 1rem + 0.5rem)` };

  return (
    <li role="none" style={indent}>
      {children}
    </li>
  );
}
