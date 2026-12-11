import { INTERRUPT_WARNING } from './PriorityControl.js';

export type Priority = 'next' | 'now';

/** What every inline variant of the send priority receives. */
export interface PriorityPartProps {
  priority: Priority;
  onChange: (priority: Priority) => void;
  disabled: boolean;
}

export const PRIORITY_NAME = 'When the agent reads the message';
export const ARMED_TIP = `Interrupt now is armed for the next message. ${INTERRUPT_WARNING}`;
export const IDLE_TIP = 'After current step: the agent reads the message when its tool call ends. Click to arm Interrupt now for one message.';
export const SMALL_ICON = 'h-3.5 w-3.5';
