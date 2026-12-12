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
  /** The row is the located one: its card (data-chat-card) gets the highlight ring. */
  highlighted: boolean;
  surfaceProps: Record<string, unknown>;
  children: ReactNode;
}

const HIGHLIGHT = '[&_[data-chat-card]]:ring-2 [&_[data-chat-card]]:ring-primary [&_[data-chat-card]]:ring-offset-1 [&_[data-chat-card]]:ring-offset-bg';

export function ChatMessageRow({ role, rowClass, highlighted, surfaceProps, children }: ChatMessageRowProps) {
  return (
    <div data-chat-role={role} className={highlighted ? `${rowClass} ${HIGHLIGHT}` : rowClass}>
      {Object.keys(surfaceProps).length > 0 ? (
        <div {...surfaceProps}>{children}</div>
      ) : (
        children
      )}
    </div>
  );
}
