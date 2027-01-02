import { Text, Tooltip } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '#dsl-components/data/types.js';
import { TimeColumnFork } from '#dsl-forks/TimeColumnFork.js';
import { describeTimeInState, timeInState } from '#dsl-components/logic/time.js';

/** Time in state ("3m") with the sentence in a tooltip, in the fixed width age column (ROW_TIME_COLUMN: the text changing never moves the columns). */
export function TimeInState({ session, now }: { session: AgentRow; now: number }) {
  const text = timeInState(session.statusUpdatedAt, now);
  if (text === '') {
    return (
      <TimeColumnFork>
        <Text text="" data={{ 'herdr-age-empty': '' }} visuallyHidden />
      </TimeColumnFork>
    );
  }
  return (
    <TimeColumnFork>
      <Tooltip content={describeTimeInState(session.statusUpdatedAt, now)}>
        <Text text={text} size="xs" tone="muted" tabular data={{ 'herdr-age': '' }} />
      </Tooltip>
    </TimeColumnFork>
  );
}
