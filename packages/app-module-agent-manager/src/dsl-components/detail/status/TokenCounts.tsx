import { Scope, Text } from '../deps.js';
import type { SessionCostDto } from '../deps.js';
import { StatusTokenCounts } from '../../../dsl-forks/StatusTokenCounts.js';
import { costEstimateNote, sessionCostLines } from './costText.js';
import { formatTokens, groupDigits } from './format.js';

/**
 * Tokens of the last API call as the status line shows them: the prompt size going up, the answer coming down. Either one alone is shown when only one is known.
 * The tooltip also carries the estimated cost of the session as rows (main session, sub-agents, total) and says it is an estimate from a dated price table.
 */
export function TokenCounts({ tokensIn, tokensOut, cost }: { tokensIn: number | undefined; tokensOut: number | undefined; cost?: SessionCostDto | undefined }) {
  const parts = [
    tokensIn === undefined ? undefined : `${groupDigits(tokensIn)} tokens in the prompt of the last call`,
    tokensOut === undefined ? undefined : `${groupDigits(tokensOut)} tokens in its answer (grows while it streams)`,
  ].filter((part) => part !== undefined);

  const rows =
    cost === undefined
      ? []
      : sessionCostLines(cost).map((line) => ({
          label: line.label,
          value: (
            <Scope>
              <Text
                text={line.value}
                weight="medium"
                tabular
                tone={line.missing ? 'muted' : 'default'}
                data={{ 'cost-line': '' }}
              />
            </Scope>
          ),
        }));

  const note = cost === undefined ? '' : ` ${costEstimateNote(cost.total)} Cost covers every message of the session and of its sub-agents, not only the last call.`;

  return (
    <StatusTokenCounts
      parts={parts}
      rows={rows}
      content={`${parts.join('; ')}. Same numbers as the Claude Code status line (they are the last call, not running totals).${note}`}
      tokensInFormatted={tokensIn === undefined ? undefined : formatTokens(tokensIn)}
      tokensOutFormatted={tokensOut === undefined ? undefined : formatTokens(tokensOut)}
      ariaLabel={`Tokens: ${parts.join(', ')}`}
    />
  );
}
