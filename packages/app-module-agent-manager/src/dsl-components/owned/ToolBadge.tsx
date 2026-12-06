import { Tooltip } from '@wadeck-app/dsl-ui';
import { TOOL_GUARDRAILS_NOTE } from '../logic/launchForm.js';
import { TOOL_LABEL } from '../logic/owned.js';
import type { SessionRowDto } from '../shared.js';
import { Chip } from '../ui/Chip.js';

/** OpenCode or Codex (#189): the name of the tool next to the host, with what is not covered by the Claude guardrails plugin. Nothing for Claude Code. */
export function ToolBadge({ session, iconOnly = false }: { session: Pick<SessionRowDto, 'tool'>; iconOnly?: boolean }) {
  if (session.tool === undefined) {
    return null;
  }
  const name = TOOL_LABEL[session.tool];
  return (
    <Tooltip content={`${name}: ${TOOL_GUARDRAILS_NOTE}`}>
      <Chip data-tool-badge={session.tool} variant="neutral">
        {iconOnly ? <span className="sr-only">{name}</span> : name}
      </Chip>
    </Tooltip>
  );
}
