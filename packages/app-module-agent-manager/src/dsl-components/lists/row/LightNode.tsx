import type { ReactNode } from 'react';
import { StateLight } from '#dsl-forks/StateLight.js';
import { herdrLight } from '#dsl-components/logic/list/herdrRow.js';
import type { AgentState } from '#dsl-components/logic/states.js';
import { StatusIcon } from '#dsl-components/ui/marks/StatusIcon.js';

export function LightNode({ state }: { state: AgentState }): ReactNode {
  const light = herdrLight(state);
  if (light.kind === 'spinner') {
    return <StatusIcon state="working" size="xs" labelled={false} />;
  }
  if (light.kind === 'icon') {
    return <StatusIcon state={state} size="xs" labelled={false} />;
  }
  return <StateLight kind={light.kind} />;
}
