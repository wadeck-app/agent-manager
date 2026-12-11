import { Tooltip } from '../deps.js';
import { PRIORITY_SLOT, PRIORITY_WORD } from './SendStatus.js';

/** The priority of a sent message, said ONLY when it is special: "interrupt" (it aborted the running tool call). The default, After current step, is not repeated on every message. */
export function PriorityWord({ priority }: { priority: 'next' | 'now' | undefined }) {
  if (priority !== 'now') {
    return null;
  }
  return (
    <Tooltip content="Interrupt now: this message aborted the tool call the agent was running">
      <span role="img" aria-label="Interrupt now" tabIndex={0} data-send-slot="priority" className={`${PRIORITY_SLOT} text-warning-text`}>
        {PRIORITY_WORD.now}
      </span>
    </Tooltip>
  );
}
