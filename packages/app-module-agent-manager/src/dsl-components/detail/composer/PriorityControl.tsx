import { SegmentedControl } from '@wadeck-app/dsl-ui';
import { Tooltip } from '../deps.js';

// A phone: the two choices are wider than the composer (about 288 px): the group may wrap as the last resort.
const PRIORITY_GROUP = 'flex max-w-full flex-wrap items-center';

/** What the group says to hover and to focus about "Interrupt now": what is lost, that sending is immediate, and that the mode is armed for one message only. */
export const INTERRUPT_WARNING = "Interrupting aborts the tool call the agent is running right now: work in that call is lost. The message is sent as soon as you press Send or Enter, with no further question. This mode is for one message only: after the send it goes back to 'After current step'.";

const AFTER_MEANING = 'After current step: the agent reads the message after its current tool call finishes. Nothing is interrupted.';

const PRIORITY_OPTIONS = [
  { value: 'next', label: 'After current step' },
  { value: 'now', label: 'Interrupt now' },
];

/**
 * Choice of when the agent reads the message, as a dsl-ui SegmentedControl (radio group): "After current step" is the default and safe one. "Interrupt now" aborts the tool call the agent is running. There is no second confirmation: choosing
 * the mode IS the confirmation, the warning is in the tooltip of the group (hover and keyboard focus), and the mode is armed for ONE message (the composer goes back to "After current step" after a send).
 */
export function PriorityControl({ priority, onChange, disabled }: { priority: 'next' | 'now'; onChange: (priority: 'next' | 'now') => void; disabled: boolean }) {
  return (
    <div className={PRIORITY_GROUP}>
      <Tooltip content={`${AFTER_MEANING} ${INTERRUPT_WARNING}`}>
        <SegmentedControl ariaLabel="When the agent reads the message" size="sm" options={PRIORITY_OPTIONS} value={priority} onChange={(value) => onChange(value === 'now' ? 'now' : 'next')} disabled={disabled} />
      </Tooltip>
    </div>
  );
}

/** The second confirmation of an interrupting send: says what is lost and asks for an explicit click. */
