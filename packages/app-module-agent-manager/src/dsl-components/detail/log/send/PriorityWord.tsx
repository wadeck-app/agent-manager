import { Tooltip } from '#dsl-components/detail/deps.js';
import { PRIORITY_WORD } from './SendStatus.js';
import { PriorityWordFork } from '#dsl-forks/PriorityWordFork.js';

/** The priority of a sent message, said ONLY when it is special: "interrupt" (it aborted the running tool call). The default, After current step, is not repeated on every message. */
export function PriorityWord({ priority }: { priority: 'next' | 'now' | undefined }) {
  if (priority !== 'now') {
    return null;
  }
  return (
    <Tooltip content="Interrupt now: this message aborted the tool call the agent was running">
      <PriorityWordFork>{PRIORITY_WORD.now}</PriorityWordFork>
    </Tooltip>
  );
}
