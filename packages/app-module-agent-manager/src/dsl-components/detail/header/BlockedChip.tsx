import { ChipButton } from '@wadeck-app/dsl-ui';
import type { GuardrailBlocksDto } from '#dsl-components/shared.js';
import { recentChipLabel, recentChipRows, recentChipTooltip } from '#dsl-components/logic/guardrails.js';
import { Tooltip } from '../deps.js';
import { requestRailTab } from '../railRequest.js';

/**
 * ONE small counter in the header of the open agent: "3 blocked" by a guardrail in the LAST 30 MINUTES, with the categories in its tooltip. Nothing when there is
 * no recent block (the full history is on the Guardrails page and in the Permissions tab). A click opens the Permissions tab of the panel beside the log.
 */
export function BlockedChip({ sessionId, blocks }: { sessionId: string; blocks: GuardrailBlocksDto | undefined }) {
  const label = recentChipLabel(blocks);
  if (blocks === undefined || label === '') {
    return null;
  }
  return (
    <Tooltip side="bottom" rows={recentChipRows(blocks)} content={recentChipTooltip(blocks)} maxWidth="sm">
      <ChipButton data-blocked-chip="" tone="warning" icon="shield-alert" aria-label={`${label} in the last 30 min. Open the Permissions tab`} onClick={() => requestRailTab(sessionId, 'permissions')}>
        {label}
      </ChipButton>
    </Tooltip>
  );
}
