import type { ReactNode } from 'react';
import type { MarkState } from './deliveryState.js';

/** What a message you sent says about its delivery: the state, the words behind it, when the agent reads it, and what can be done about a problem. */
export interface SendStatus {
  state: MarkState;
  reason: string;
  hint: string;
  priority?: 'next' | 'now';
  /** Retry / dismiss of a message that failed or was not confirmed. */
  actions?: ReactNode;
}

/*
 * The state of a sent message is plain text (D67, user decision: no icon). It is shift-free by construction: the state word and the priority word live in boxes
 * of fixed width and one line, so the pending row (sending, sent), the transcript copy (delivered) and a problem all take the same room.
 */

/** The room of the thread button: the header line of a sent message is as high as one that has it, so the button appearing moves nothing. */
export const SEND_LINE = 'min-h-[1.625rem]';
/** The box of the state word, the same whatever the state, as wide as the longest word ("unconfirmed", 11 characters) in the unit of its own font: nothing is cut. A longer reason is in the tooltip. */
export const STATE_SLOT = 'inline-block w-[12ch] shrink-0 whitespace-nowrap text-xs leading-none';
/** The box of the priority word, there with or without a priority. */
export const PRIORITY_SLOT = 'inline-block w-[11ch] shrink-0 whitespace-nowrap text-xs leading-none';

/** The word a state is shown as: what the person would say. */
export const LABEL_WORD: Record<MarkState, string> = { sending: 'sending', delivered: 'sent', seen: 'delivered', failed: 'failed', unconfirmed: 'unconfirmed' };

/** When the agent reads the message, as a word. */
export const PRIORITY_WORD = { next: 'after step', now: 'interrupt' } as const;
