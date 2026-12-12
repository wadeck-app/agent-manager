import { useChatLayout, VerticalStack, HorizontalStack, Card } from '../deps.js';
import { ChatMessage } from './ChatMessage.js';
import { CHAT_LAYOUTS } from './chatLayouts.js';
import { HIGHLIGHT } from './frameStyles.js';
import type { FrameProps } from './frameTypes.js';
import { RowHeader } from './RowHeader.js';
import type { RowModel } from './rowModel.js';
import { TimeLabel } from './TimeLabel.js';

function isMessage(model: RowModel): model is RowModel & { role: 'user' | 'assistant' } {
  return model.role === 'user' || model.role === 'assistant';
}

export function ChatFrame({ model, open, onToggle, context, now, highlighted, onThread }: FrameProps) {
  const layout = CHAT_LAYOUTS[useChatLayout()];
  const expandable = model.expandable;
  const bodyOpen = !expandable || open;
  const body = bodyOpen && model.body !== null ? model.body(context) : null;
  const ring = highlighted ? HIGHLIGHT : '';
  if (isMessage(model)) {
    return <ChatMessage model={model} layout={layout} body={body} now={now} ring={ring} {...(onThread === undefined ? {} : { onThread })} />;
  }
  return (
    <VerticalStack gap="gap-1" data-frame-container="">
      <HorizontalStack gap="gap-2" itemSizes={['flex', undefined]}>
        <RowHeader model={model} expandable={expandable} open={open} onToggle={() => onToggle(model.key)} />
        <TimeLabel timestamp={model.timestamp} now={now} />
      </HorizontalStack>
      {open && expandable && body !== null ? <Card border padding="sm">{body}</Card> : null}
    </VerticalStack>
  );
}
