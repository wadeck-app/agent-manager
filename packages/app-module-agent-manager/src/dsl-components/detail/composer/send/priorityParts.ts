export type Priority = 'next' | 'now';

/** What the bolt toggle of the send priority receives. */
export interface PriorityPartProps {
  priority: Priority;
  onChange: (priority: Priority) => void;
  disabled: boolean;
}

/** What the bolt says to hover and to focus about "Interrupt now": what is lost, that sending is immediate, and that the mode is armed for one message only. */
export const INTERRUPT_WARNING = "Interrupting aborts the tool call the agent is running right now: work in that call is lost. The message is sent as soon as you press Send or Enter, with no further question. This mode is for one message only: after the send it goes back to 'After current step'.";

export const ARMED_TIP = `Interrupt now is armed for the next message. ${INTERRUPT_WARNING}`;
export const IDLE_TIP = 'After current step: the agent reads the message when its tool call ends. Click to arm Interrupt now for one message.';
