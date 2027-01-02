import type { ReactNode } from 'react';
import type { ChatLayoutVariant } from '#dsl-components/detail/deps.js';
import type { MessageStyle } from './chatLayouts.js';
import { MessageLeadFork } from '#dsl-forks/detail/log/MessageLeadFork.js';

/** The column before the text of a message, in the layouts that have one (the terminal: a text glyph for the sender). */
export function MessageLead({ look, layout, role }: { look: MessageStyle; layout: ChatLayoutVariant; role: 'user' | 'assistant' }): ReactNode {
  if (look.lead !== 'prefix') {
    return null;
  }
  return <MessageLeadFork prefix={look.prefix} layout={layout} role={role} />;
}
