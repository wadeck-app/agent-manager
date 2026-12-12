import type { SubagentDto } from './api.js';

/** What a sub-agent is shown as. The server's status (facts from the meta and the file times), upgraded to 'failed' when the call that started it is known to have failed. */
export type SubagentStatus = SubagentDto['status'];

export interface StatusLook {
  label: string;
  /** Colour of the icon (a semantic hue token). The shapes differ too: colour is never the only signal. */
  text: string;
  /** Fill of a bar segment of this status. */
  bar: string;
  iconClass: string;
}

/** Shape AND colour: a spinner (yellow) is active (written lately, no end marker: probably running), a check (green) finished, a cross (red) failed, a dashed circle (grey) idle. Classes are written in full for Tailwind. */
export const STATUS_LOOK: Record<SubagentStatus, StatusLook> = {
  active: { label: 'Active', text: 'text-hue-yellow', bar: 'bg-hue-yellow', iconClass: 'animate-spin motion-reduce:animate-none' },
  finished: { label: 'Finished', text: 'text-hue-green', bar: 'bg-hue-green', iconClass: '' },
  failed: { label: 'Failed', text: 'text-hue-red', bar: 'bg-hue-red', iconClass: '' },
  idle: { label: 'Idle', text: 'text-muted', bar: 'bg-muted', iconClass: '' },
  unknown: { label: 'Status unknown', text: 'text-warning-text', bar: 'bg-muted', iconClass: '' },
};

export const STATUS_ORDER: readonly SubagentStatus[] = ['active', 'unknown', 'failed', 'idle', 'finished'];
