import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ReplyMessageDto, ThreadAnchor } from '../deps.js';
import type { SendStatus } from './SendStatus.js';
import type { SystemModel } from './systemModel.js';

/** What a row needs from its container to open nested lines (the calls of a group). */
export interface OpenContext {
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
}

/** Everything the chat frame needs to draw a row. */
export interface RowModel {
  key: string;
  /** user: right in chat; assistant: left bubble; tool and meta: plain lines; */
  role: 'user' | 'assistant' | 'tool' | 'meta';
  icon: LucideIcon;
  iconClass: string;
  label: string;
  /** One line (every collapsed header). */
  summary: string;
  timestamp?: number;
  /** Status icon, duration, counts, at the end of the header. */
  trailing?: ReactNode;
  /** A message you sent: its delivery state, drawn by the look of the A/B question "Send status" (SendStatus.tsx) instead of `trailing`. */
  send?: SendStatus;
  tone: 'normal' | 'muted' | 'error';
  /** 'interrupt': a message that aborted the running tool call (an orange outline on its bubble). */
  cue?: 'interrupt';
  /**
   * Collapsed until clicked (tool calls, thinking, notices). Messages are open. FALSE also when there is nothing to open that the header does not already say
   * (a notice whose text is its own summary, a hook that printed nothing): the row is then a static line with a faint chevron, never a button that opens an empty body.
   */
  expandable: boolean;
  body: ((context: OpenContext) => ReactNode) | null;
  /** A message of the conversation: the transcript entry a thread can stop at (or why it cannot). Absent for every other row. */
  anchor?: ThreadAnchor;
  /** The native tooltip of the header (a group: one line per call). */
  tooltip?: string;
  /** The id of the tool call, for the highlight of its sub-agent. */
  callId?: string;
  subagentId?: string;
  /** A run of hooks and turn rows condensed into ONE line (see systemModel.tsx). */
  system?: SystemModel;
}

/** The server's record of a message (state, priority), by the client message id of the marker. */
export type DeliveryLookup = (messageId: string) => ReplyMessageDto | undefined;

/** The body of a row adds something to its one-line summary: more lines, a cut summary, or more than the text. */
export function exceeds(text: string, summary: string): boolean {
  return text.trim() !== summary;
}
