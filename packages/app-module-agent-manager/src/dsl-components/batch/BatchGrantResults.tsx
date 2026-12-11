import { Banner, Collapsible, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { BatchGrantResult, BatchGrantStatus } from '../shared.js';
import { grantProblemText, grantSummaryText, splitGrantResults } from './batchBypass.js';

const PROBLEM_TONE: Record<BatchGrantStatus, 'success' | 'danger' | 'warning'> = { granted: 'success', refused: 'danger', failed: 'danger', 'not-attempted': 'warning' };

/**
 * The answer of a batch grant, in few lines: one summary, then ONE line per session that went wrong (its name and its status with the reason, failures first),
 * and the sessions that were granted behind a collapsed list (their status is the summary's: nothing to repeat per session).
 */
export function BatchGrantResults({ results, error, busy }: { results: readonly BatchGrantResult[]; error: string; busy: boolean }) {
  const { problems, granted } = splitGrantResults(results);
  return (
    <VerticalStack gap="gap-3" data-batch-results="">
      <Text text={grantSummaryText(results)} weight="medium" live data={{ batchSummary: '' }} />
      {error === '' ? null : <Banner variant="danger">{error}</Banner>}
      {problems.length === 0 ? null : (
        <VerticalStack as="ul" ariaLabel="Results" gap="gap-1.5">
          {problems.map((result) => (
            <VerticalStack key={result.sessionId} as="li" gap="gap-0" data-result-status={result.status}>
              <Text text="" wrap="words">
                <Text text={result.name} weight="medium" />
                <Text text={`: ${grantProblemText(result)}`} tone={PROBLEM_TONE[result.status]} />
              </Text>
            </VerticalStack>
          ))}
        </VerticalStack>
      )}
      {granted.length === 0 ? null : (
        <Collapsible title={`Granted sessions (${granted.length})`}>
          <VerticalStack as="ul" ariaLabel="Granted sessions" gap="gap-0.5">
            {granted.map((result) => (
              <VerticalStack key={result.sessionId} as="li" gap="gap-0" data-result-status={result.status}>
                <Text text={result.name} size="sm" truncate />
              </VerticalStack>
            ))}
          </VerticalStack>
        </Collapsible>
      )}
      {busy ? <Spinner size="sm" label="Waiting for the PIN and the plugin..." /> : null}
    </VerticalStack>
  );
}
