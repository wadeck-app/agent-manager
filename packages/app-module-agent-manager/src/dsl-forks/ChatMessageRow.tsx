/**
 * @fork
 * @upstream RowContainer
 * @lacks a row container that accepts layout-specific classes and spreads data-* attributes for chat messages
 * @considered Card, VerticalStack
 */
import type { ReactNode } from 'react';
import { Card } from '@wadeck-app/dsl-ui';
import { chatClassesOf, type ChatLayoutId } from '../commons/chatLayoutClasses.js';

export interface ChatMessageRowProps {
  role: 'user' | 'assistant';
  /** The chat layout: the fork maps it (and the role) to the row and card classes. */
  layout: ChatLayoutId;
  /** The message interrupted the running step: the interrupt cue replaces its tone. */
  interrupted: boolean;
  /** A muted message (dimmed). */
  muted: boolean;
  /** The row is the located one: its card (data-chat-card) gets the highlight ring. */
  highlighted: boolean;
  surfaceProps: Record<string, unknown>;
  /** The content of the card. */
  children: ReactNode;
}

const HIGHLIGHT = '[&_[data-chat-card]]:ring-2 [&_[data-chat-card]]:ring-primary [&_[data-chat-card]]:ring-offset-1 [&_[data-chat-card]]:ring-offset-bg';

export function ChatMessageRow({ role, layout, interrupted, muted, highlighted, surfaceProps, children }: ChatMessageRowProps) {
  const classes = chatClassesOf(layout);
  const side = classes[role];
  const toneClass = interrupted ? classes.interrupt : side.tone;
  const cardClass = `${side.card} ${toneClass} ${muted ? 'opacity-80' : ''}`;
  const rowClass = `${classes.column} ${side.outer}`;
  // A layout with `bare` draws everything with its classes: a plain div, not the Card (its border, shadow, surface and padding would fight them).
  const card =
    side.bare === true ? (
      <div className={cardClass} data-chat-card="">
        {children}
      </div>
    ) : (
      <Card className={cardClass} data-chat-card="">
        {children}
      </Card>
    );
  return (
    <div data-chat-role={role} className={highlighted ? `${rowClass} ${HIGHLIGHT}` : rowClass}>
      {Object.keys(surfaceProps).length > 0 ? (
        <div {...surfaceProps} className={side.wrapper}>
          {card}
        </div>
      ) : (
        card
      )}
    </div>
  );
}
