import { createProcessInspector } from '@wadeck-app/agent-manager-core';
import type { ProcessInspector } from '@wadeck-app/agent-manager-core';

/*
 * The pid-reuse check of decision 30 for the commands that read the Claude Code registry (research/proc-start.md): a pid taken by another program is listed
 * NOT alive, with the reason. Same rule as the module (backend/registryRead.ts): `AGENT_MANAGER_PROC_CHECK=off` switches the check off (liveness is pid-only
 * again); the tests use the seam below, nothing else should set it.
 */

/** undefined: not chosen yet (the environment decides at the first use); null: off; else the inspector in use. */
let chosen: ProcessInspector | null | undefined;

/** Test seam: a fake inspector, or `null` for none; `undefined` goes back to the environment's choice. */
export function useProcessInspector(next: ProcessInspector | null | undefined): void {
  chosen = next;
}

/** The inspector to give to the registry reader, or undefined when the check is off. */
export function processInspector(env: NodeJS.ProcessEnv): ProcessInspector | undefined {
  chosen ??= env['AGENT_MANAGER_PROC_CHECK'] === 'off' ? null : createProcessInspector();
  return chosen ?? undefined;
}
