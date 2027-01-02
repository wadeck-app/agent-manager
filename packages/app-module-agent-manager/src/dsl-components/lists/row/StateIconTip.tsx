import { Tooltip } from '@wadeck-app/dsl-ui';
import type { AgentRow } from '#dsl-components/data/types.js';
import { STATE_MEANING } from '#dsl-components/logic/states.js';
import { StatusIcon } from '#dsl-components/ui/marks/StatusIcon.js';

/** The state icon with the meaning of the state in its tooltip. */
export function StateIconTip({ session, size }: { session: AgentRow; size?: 'xs' | 'sm' | 'md' }) {
  const tooltipText = session.model === undefined ? STATE_MEANING[session.state] : `${STATE_MEANING[session.state]} Model: ${session.model.displayName}.`;
  return (
    <Tooltip content={tooltipText} side="left">
      <StatusIcon state={session.state} size={size} />
    </Tooltip>
  );
}
