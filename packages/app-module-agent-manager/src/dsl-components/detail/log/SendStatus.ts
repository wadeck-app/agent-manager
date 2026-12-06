import type { ReactNode } from 'react';
import type { MarkState } from './DeliveryMark.js';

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
 * The look of the delivery state of a sent message (A/B question "Send status", logic/uiVariants.ts). Every look is shift-free by construction: the indicator
 * lives in a box whose size does not depend on the state (a fixed slot, a fixed-width label, or an absolute overlay), so the pending row (sending, sent), the
 * transcript copy (delivered) and a problem all take the same room.
 */

/** The one box of an icon: the size of the icon of the log, whatever the state. */
export const SEND_SLOT = 'inline-flex h-am-icon-sm w-am-icon-sm shrink-0 items-center justify-center';
/** The room of the thread button: the header line of a sent message is as high as one that has it, so the button appearing moves nothing. */
export const SEND_LINE = 'min-h-[1.625rem]';
export const LABEL_SLOT = 'inline-flex h-am-icon-sm w-20 shrink-0 items-center truncate text-xs leading-none';
export const EDGE_BODY = 'relative pr-6 text-sm leading-am-log';
export const EDGE_SLOT = 'absolute right-0 top-0 flex w-am-icon-sm items-center justify-center';
export const CORNER_BODY = 'relative pr-6';
export const CORNER_SLOT = 'absolute bottom-0 right-0 inline-flex h-am-icon-sm w-am-icon-sm items-center justify-center';
export const BAR_HIT = 'absolute inset-y-0 left-0 w-2 items-stretch justify-start';
export const BAR = 'block w-1 self-stretch rounded-full';

/** The word a state is shown as in the label look: what the person would say. */
export const LABEL_WORD: Record<MarkState, string> = { sending: 'sending', delivered: 'sent', seen: 'delivered', failed: 'failed', unconfirmed: 'unconfirmed' };

/** The colour of the bar look (classes in full: one built at run time has no CSS rule). */
export const BAR_COLOR: Record<MarkState, string> = { sending: 'bg-muted', delivered: 'bg-hue-blue', seen: 'bg-hue-green', failed: 'bg-hue-red', unconfirmed: 'bg-warning' };
