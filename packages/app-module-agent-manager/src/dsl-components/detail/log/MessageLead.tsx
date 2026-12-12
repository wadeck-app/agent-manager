import type { ReactNode } from 'react';
import type { MessageStyle } from './chatLayouts.js';
import { MessageLeadFork } from '../../../dsl-forks/detail/log/MessageLeadFork.js';

/** The column before the text of a message, in the layouts that have one (the terminal: a text glyph for the sender). */
export function MessageLead({ style }: { style: MessageStyle }): ReactNode {
  if (style.lead !== 'prefix') {
    return null;
  }
  return <MessageLeadFork prefix={style.prefix} leadClass={style.leadClass} />;
}
