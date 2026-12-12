import type { ReactNode } from 'react';
import { StateLight } from '../../dsl-forks/StateLight.js';
import { herdrLight } from '../logic/herdrRow.js';
import type { AgentState } from '../logic/states.js';
import { StatusIcon } from '../ui/StatusIcon.js';

export function LightNode({ state }: { state: AgentState }): ReactNode {
  const light = herdrLight(state);
  if (light.kind === 'spinner') {
    return <StatusIcon state="working" sizeClass="h-3 w-3" labelled={false} />;
  }
  if (light.kind === 'icon') {
    return <StatusIcon state={state} sizeClass="h-3.5 w-3.5" labelled={false} />;
  }
  return <StateLight kind={light.kind} />;
}
