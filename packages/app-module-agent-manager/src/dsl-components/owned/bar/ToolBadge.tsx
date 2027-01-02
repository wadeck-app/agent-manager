import { Badge } from '@wadeck-app/dsl-ui';
import { TOOL_GUARDRAILS_NOTE } from '#dsl-components/logic/forms/launchForm.js';
import { TOOL_LABEL } from '#dsl-components/logic/owned.js';
import type { SessionRowDto } from '#dsl-components/shared.js';

/** OpenCode or Codex (#189): the name of the tool next to the host, with what is not covered by the Claude guardrails plugin. Nothing for Claude Code. */
export function ToolBadge({ session, iconOnly = false }: { session: Pick<SessionRowDto, 'tool'>; iconOnly?: boolean }) {
  if (session.tool === undefined) {
    return null;
  }
  const name = TOOL_LABEL[session.tool];
  // Icon-only: no visible text, the name stays the accessible name.
  return <Badge label={iconOnly ? '' : name} ariaLabel={iconOnly ? name : undefined} tone="subtle" title={`${name}: ${TOOL_GUARDRAILS_NOTE}`} data={{ 'tool-badge': session.tool }} />;
}
