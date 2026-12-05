import { createProcessInspector, readSessionRegistry } from '@wadeck-app/agent-manager-core';
import type { ProcessInspector, ReadOptions, RegistryResult } from '@wadeck-app/agent-manager-core';

/*
 * The one place where the module reads the Claude Code registry with the pid-reuse check of decision 30 (research/proc-start.md): every read goes through
 * `readRegistry`, so a pid taken by another program is listed NOT alive, with the reason, instead of a dead session shown alive. The inspector is shared
 * (one PowerShell question for all the pids, answers cached for a few seconds). A session whose start time cannot be compared is `livenessCheck: 'unknown'`.
 * `AGENT_MANAGER_PROC_CHECK=off` switches the check off (liveness is pid-only again); the test setup uses it, nothing else should.
 */

/** undefined: not chosen yet (the environment decides at the first read); null: off; else the inspector in use. */
let chosen: ProcessInspector | null | undefined;

/** Test seam: a fake inspector, or `null` for none; `undefined` goes back to the environment's choice. */
export function useProcessInspector(next: ProcessInspector | null | undefined): void {
  chosen = next;
}

function inspector(): ProcessInspector | undefined {
  chosen ??= process.env['AGENT_MANAGER_PROC_CHECK'] === 'off' ? null : createProcessInspector();
  return chosen ?? undefined;
}

export function readRegistry(dir: string, options: ReadOptions = {}): Promise<RegistryResult> {
  const active = inspector();
  return readSessionRegistry(dir, active === undefined ? options : { ...options, inspector: active });
}
