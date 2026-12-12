import { Text, Tooltip } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '../data/types.js';
import { describeTimeInState, timeInState } from '../logic/time.js';

/** Time in state ("3m") with the sentence in a tooltip, in the fixed age column. */
export function TimeInState({ session, now }: { session: AgentRow; now: number }) {
  const text = timeInState(session.statusUpdatedAt, now);
  if (text === '') {
    return <Text text="" data={{ 'herdr-age-empty': '' }} visuallyHidden />;
  }
  return (
    <Tooltip content={describeTimeInState(session.statusUpdatedAt, now)}>
      <Text text={text} size="xs" tone="muted" tabular data={{ 'herdr-age': '' }} />
    </Tooltip>
  );
}
