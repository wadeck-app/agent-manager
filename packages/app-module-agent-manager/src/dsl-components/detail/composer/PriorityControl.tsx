import { Clock, Zap } from 'lucide-react';
import { ChipButton } from '@wadeck-app/dsl-ui';
import { Tooltip } from '../deps.js';

// The chip owns a 22 px height (py-0.5); the composer footer was laid out for the 26 px of the former buttons, hence the important py-1 (the two utilities would otherwise be ordered by Tailwind), and the gap between the icon and the label.
const PRIORITY_CHIP = '!py-1 gap-1.5';

// A phone: the two choices are 282 px of buttons, more than the composer is wide (about 288 px): a tighter gap, no divider, and a wrap as the last resort.
const PRIORITY_GROUP = 'flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-1 sm:gap-x-3';
const PRIORITY_DIVIDER = 'hidden h-4 w-px bg-border sm:block';

/** What the "Interrupt now" chip says to hover and to focus: what is lost, that sending is immediate, and that the mode is armed for one message only. */
export const INTERRUPT_WARNING = "Interrupting aborts the tool call the agent is running right now: work in that call is lost. The message is sent as soon as you press Send or Enter, with no further question. This mode is for one message only: after the send it goes back to 'After current step'.";

/**
 * Toggle group of two real buttons (aria-pressed): both have an outline at rest, the selected one is filled. Choice of when the agent reads the message. "After current step" is the default and safe one. "Interrupt now" is visually apart (a gap and a
 * warning colour when armed) because it aborts the tool call the agent is running. There is no second confirmation: choosing the mode IS the confirmation, the
 * warning is in the tooltip of the chip (hover and keyboard focus), and the mode is armed for ONE message (the composer goes back to "After current step" after a send).
 */
export function PriorityControl({ priority, onChange, disabled }: { priority: 'next' | 'now'; onChange: (priority: 'next' | 'now') => void; disabled: boolean }) {
  return (
    <div role="group" aria-label="When the agent reads the message" className={PRIORITY_GROUP}>
      <Tooltip content="The agent reads the message after its current tool call finishes. Nothing is interrupted.">
        <ChipButton shape="square" emphasis="strong" className={PRIORITY_CHIP} active={priority === 'next'} aria-pressed={priority === 'next'} disabled={disabled} onClick={() => onChange('next')}>
          <Clock aria-hidden="true" className="h-3.5 w-3.5" />
          After current step
        </ChipButton>
      </Tooltip>
      <span aria-hidden="true" className={PRIORITY_DIVIDER} />
      <Tooltip content={INTERRUPT_WARNING}>
        {/* Resting: the outline of the chip, like the first option. Armed: the red palette, the only warning-like state of the toggle. */}
        <ChipButton shape="square" color={priority === 'now' ? 'red' : undefined} className={PRIORITY_CHIP} active={priority === 'now'} aria-pressed={priority === 'now'} disabled={disabled} onClick={() => onChange(priority === 'now' ? 'next' : 'now')}>
          <Zap aria-hidden="true" className="h-3.5 w-3.5" />
          Interrupt now
        </ChipButton>
      </Tooltip>
    </div>
  );
}

/** The second confirmation of an interrupting send: says what is lost and asks for an explicit click. */
