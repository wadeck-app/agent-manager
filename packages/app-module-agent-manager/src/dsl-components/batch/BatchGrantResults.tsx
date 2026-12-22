import { Banner, Collapsible, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { BatchGrantResult, BatchGrantStatus } from '../shared.js';
import { grantedBySession, groupGrantProblems, grantSummaryText } from './batchBypass.js';

const PROBLEM_TONE: Record<BatchGrantStatus, 'success' | 'danger' | 'warning'> = { granted: 'success', refused: 'danger', failed: 'danger', 'not-attempted': 'warning' };

/**
 * The answer of a batch grant, in few lines: one summary (it counts bypasses: one per session and category), then ONE line per outcome that went wrong (the sessions,
 * their categories listed once, the status with the reason said once; failures first), and the granted sessions behind a collapsed list with their categories.
 */
export function BatchGrantResults({ results, error, busy }: { results: readonly BatchGrantResult[]; error: string; busy: boolean }) {
  const problems = groupGrantProblems(results);
  const granted = grantedBySession(results);
  return (
    <VerticalStack gap="gap-3" data-batch-results="">
      <Text text={grantSummaryText(results)} weight="medium" live data={{ batchSummary: '' }} />
      {error === '' ? null : <Banner variant="danger">{error}</Banner>}
      {problems.length === 0 ? null : (
        <VerticalStack as="ul" ariaLabel="Results" gap="gap-1.5">
          {problems.map((line) => (
            <VerticalStack key={`${line.status}|${line.sessionIds.join(',')}|${line.categories.join(',')}|${line.text}`} as="li" gap="gap-0" data-result-status={line.status}>
              <Text text="" wrap="words">
                <Text text={line.names.join(', ')} weight="medium" />
                <Text text={` (${line.categories.join(', ')})`} mono />
                <Text text={`: ${line.text}`} tone={PROBLEM_TONE[line.status]} />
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
      {busy ? <Spinner size="sm" label="Adding the bypass..." /> : null}
    </VerticalStack>
  );
}
