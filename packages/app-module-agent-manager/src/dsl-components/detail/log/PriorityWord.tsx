import { Tooltip } from '../deps.js';
import { PRIORITY_SLOT, PRIORITY_WORD } from './SendStatus.js';

/** When the agent reads the message, as a word in a box that is there with or without it: "after step" or "interrupt" (it aborted the running tool call). */
export function PriorityWord({ priority }: { priority: 'next' | 'now' | undefined }) {
  if (priority === undefined) {
    return <span data-send-slot="priority" className={PRIORITY_SLOT} />;
  }
  const interrupt = priority === 'now';
  const words = interrupt ? 'Interrupt now: this message aborted the tool call the agent was running' : 'After current step: the agent read it when its current tool call finished';
  return (
    <Tooltip content={words}>
      <span role="img" aria-label={interrupt ? 'Interrupt now' : 'After current step'} tabIndex={0} data-send-slot="priority" className={`${PRIORITY_SLOT} ${interrupt ? 'text-warning-text' : 'text-muted'}`}>
        {PRIORITY_WORD[priority]}
      </span>
    </Tooltip>
  );
}
