import type { ReactNode } from 'react';
import { Card, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useChatLayout, type ThreadAnchor } from '../deps.js';
import { ClampedBody } from './ClampedBody.js';
import { PLAIN_LABEL, type ChatLayout } from './chatLayouts.js';
import { MessageLead } from './MessageLead.js';
import { SendMeta } from './SendMeta.js';
import { SendHeaderLine } from '../../../dsl-forks/detail/log/SendHeaderLine.js';
import { ThreadButton } from './ThreadButton.js';
import { TimeLabel } from './TimeLabel.js';
import type { RowModel } from './rowModel.js';
import { ChatMessageRow } from '../../../dsl-forks/ChatMessageRow.js';
import { ChatMessageToolbar } from '../../../dsl-forks/ChatMessageToolbar.js';

export interface ChatMessageProps {
  model: RowModel & { role: 'user' | 'assistant' };
  layout: ChatLayout;
  /** The content of the message (markdown, text, marks): the same for every layout. */
  body: ReactNode;
  now: number;
  /** Whether the row is the located one (the fork draws the ring). */
  highlighted: boolean;
  onThread?: (anchor: Extract<ThreadAnchor, { kind: 'ok' }>) => void;
}

/**
 * One message of the conversation (yours or the agent): the container, the sender, the age, the marks, the thread action and the body, as the layout says. The
 * same parts and actions for every layout; the layout only moves them (see chatLayouts.ts).
 */
export function ChatMessage({ model, layout, body, now, highlighted, onThread }: ChatMessageProps) {
  const role = model.role;
  const chatLayout = useChatLayout();
  const style = layout[role];
  const plain = model.label === PLAIN_LABEL[role];
  const interrupted = model.cue === 'interrupt';
  const showHeader = style.header !== 'none';
  const thread = model.anchor !== undefined && onThread !== undefined ? <ThreadButton anchor={model.anchor} onThread={onThread} /> : null;
  const time = <TimeLabel timestamp={model.timestamp} now={now} />;
  // A message you sent draws its delivery state as plain words (SendMeta.tsx); any other row keeps its trailing marks.
  const send = model.send;
  const meta = send === undefined ? model.trailing : <SendMeta status={send} />;

  const headerContent = (
    <HorizontalStack gap="gap-2" align="items-center">
      <Text
        text={model.label}
        size="xs"
        weight="medium"
        tone={model.tone === 'error' ? 'danger' : 'muted'}
      />
      {style.time === 'header' ? time : null}
      {meta}
      {thread}
    </HorizontalStack>
  );

  // The line of a sent message is as high as one with the thread button, so the button appearing when the transcript copy replaces it moves nothing.
  const header = showHeader ? (send === undefined ? headerContent : <SendHeaderLine>{headerContent}</SendHeaderLine>) : null;

  // Without a name on the screen, the sender is read aloud; a label that says more than the plain name ("You (queued)", "You, via web") is shown.
  const named = showHeader || !plain;
  const status =
    !showHeader && (meta !== undefined || interrupted || !plain) ? (
      <HorizontalStack gap="gap-2" wrap={true} align="items-center">
        {plain ? null : <Text text={model.label} size="xs" tone="muted" />}
        {meta}
      </HorizontalStack>
    ) : null;
  // Time and thread of a message without a header line.
  const inToolbar = !showHeader && (style.time === 'hover' || thread !== null);
  const toolbar = inToolbar ? (
    <ChatMessageToolbar>
      {style.time === 'hover' ? time : null}
      {thread}
    </ChatMessageToolbar>
  ) : null;

  const content = (
    <>
      {named ? null : <Text text={model.label} visuallyHidden />}
      {header}
      <ClampedBody lines={style.clampLines}>{body}</ClampedBody>
      {status}
      {toolbar}
    </>
  );
  const toneClass = interrupted ? layout.interrupt : style.tone;
  const cardClass = `${style.card} ${toneClass} ${model.tone === 'muted' ? 'opacity-80' : ''}`;
  const rowClass = `${layout.column} ${style.outer}`;
  // An agent message is surface level 3 (dsl-ui): pass to Card and VerticalStack for the data attribute (both spread data-* props).
  const surfaceProps = role === 'assistant' ? { 'data-surface-level': 3 } : {};

  const cardChildren = style.lead === 'none' ? (
    content
  ) : (
    <>
      <MessageLead style={style} />
      <VerticalStack gap="gap-1" {...surfaceProps}>
        {content}
      </VerticalStack>
    </>
  );

  const card = <Card className={cardClass} data-chat-card="">{cardChildren}</Card>;

  return <ChatMessageRow role={role} highlighted={highlighted} rowClass={rowClass} surfaceProps={surfaceProps}>{card}</ChatMessageRow>;
}
