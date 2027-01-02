import type { ReactNode } from 'react';
import type { AgentState } from '#dsl-components/logic/states.js';
import { StatusColumn } from '#dsl-components/ui/marks/StatusColumn.js';
import { GroupHeaderEndFork } from '#dsl-forks/GroupHeaderEndFork.js';
import { RollupLight } from '../row/RollupLight.js';

/**
 * The end of a group header: the settings column, then the state column, both always there (an empty column keeps its place). The settings button therefore has the same x on every
 * group, with or without a state, and the two columns sit where the "..." and state columns of the rows are (same width, same gap, same right edge).
 */
export function GroupHeaderEnd({ settings, rollup }: { settings: ReactNode; rollup: AgentState | undefined }) {
  return (
    <GroupHeaderEndFork>
      <StatusColumn>{settings}</StatusColumn>
      {rollup === undefined ? <StatusColumn>{null}</StatusColumn> : <RollupLight state={rollup} subject="group" />}
    </GroupHeaderEndFork>
  );
}
