import { Banner, Collapsible, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { BatchGrantResult, BatchGrantStatus } from '../shared.js';
import { grantedBySession, grantProblemText, grantSummaryText, splitGrantResults } from './batchBypass.js';

const PROBLEM_TONE: Record<BatchGrantStatus, 'success' | 'danger' | 'warning'> = { granted: 'success', refused: 'danger', failed: 'danger', 'not-attempted': 'warning' };

/**
 * The answer of a batch grant, in few lines: one summary, then ONE line per (session, category) pair that went wrong (the session, the category and the status with the
 * reason, failures first), and the granted pairs behind a collapsed list, one line per session with its categories (their status is the summary's: nothing to repeat).
 */
export function BatchGrantResults({ results, error, busy }: { results: readonly BatchGrantResult[]; error: string; busy: boolean }) {
  const { problems } = splitGrantResults(results);
  const granted = grantedBySession(results);
  return (
    <VerticalStack gap="gap-3" data-batch-results="">
      <Text text={grantSummaryText(results)} weight="medium" live data={{ batchSummary: '' }} />
      {error === '' ? null : <Banner variant="danger">{error}</Banner>}
      {problems.length === 0 ? null : (
        <VerticalStack as="ul" ariaLabel="Results" gap="gap-1.5">
          {problems.map((result) => (
            <VerticalStack key={`${result.sessionId}|${result.category}`} as="li" gap="gap-0" data-result-status={result.status}>
              <Text text="" wrap="words">
                <Text text={result.name} weight="medium" />
                <Text text={` (${result.category})`} mono />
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
              <VerticalStack key={result.sessionId} as="li" gap="gap-0" data-result-status="granted">
                <Text text={`${result.name}: ${result.categories.join(', ')}`} size="sm" truncate />
              </VerticalStack>
            ))}
          </VerticalStack>
        </Collapsible>
      )}
      {busy ? <Spinner size="sm" label="Waiting for the PIN and the plugin..." /> : null}
    </VerticalStack>
  );
}
