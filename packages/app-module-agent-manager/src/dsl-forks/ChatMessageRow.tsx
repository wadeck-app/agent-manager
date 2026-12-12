/**
 * @fork
 * @upstream RowContainer
 * @lacks a row container that accepts layout-specific classes and spreads data-* attributes for chat messages
 * @considered Card, VerticalStack
 */
import type { ReactNode } from 'react';

export interface ChatMessageRowProps {
  role: 'user' | 'assistant';
  rowClass: string;
  surfaceProps: Record<string, unknown>;
  children: ReactNode;
}

export function ChatMessageRow({ role, rowClass, surfaceProps, children }: ChatMessageRowProps) {
  return (
    <div data-chat-role={role} className={rowClass}>
      {Object.keys(surfaceProps).length > 0 ? (
        <div {...surfaceProps}>{children}</div>
      ) : (
        children
      )}
    </div>
  );
}
