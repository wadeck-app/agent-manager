import { useChatLayout, VerticalStack, Card } from '#dsl-components/detail/deps.js';
import { ChatMessage } from './ChatMessage.js';
import { CHAT_LAYOUTS } from './chatLayouts.js';
import type { FrameProps } from './frameTypes.js';
import { RowHeader } from './RowHeader.js';
import type { RowModel } from '../rows/rowModel.js';

function isMessage(model: RowModel): model is RowModel & { role: 'user' | 'assistant' } {
  return model.role === 'user' || model.role === 'assistant';
}

export function ChatFrame({ model, open, onToggle, context, now, highlighted, onThread }: FrameProps) {
  const layout = CHAT_LAYOUTS[useChatLayout()];
  const expandable = model.expandable;
  const bodyOpen = !expandable || open;
  const body = bodyOpen && model.body !== null ? model.body(context) : null;
  if (isMessage(model)) {
    return <ChatMessage model={model} layout={layout} body={body} now={now} highlighted={highlighted} {...(onThread === undefined ? {} : { onThread })} />;
  }
  return (
    <VerticalStack gap="gap-1" data-frame-container="">
      <RowHeader
        model={model}
        expandable={expandable}
        open={open}
        onToggle={() => onToggle(model.key)}
        now={now}
        body={open && expandable && body !== null ? <Card border padding="sm">{body}</Card> : null}
      />
    </VerticalStack>
  );
}
