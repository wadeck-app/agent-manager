import { Badge, ButtonAction, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { olderAge, olderBlockedText, olderName } from '#dsl-components/logic/list/olderSessions.js';
import type { OlderSession } from '#dsl-components/shared.js';

/** One past session: what names it, where and when it ran, and its Resume button (off, with the reason as its tooltip, when it cannot work). */
export function OlderRow({ row, now, resumeOff, onResume }: { row: OlderSession; now: number; resumeOff: string; onResume: () => void }) {
  const age = olderAge(row.lastActivityAt, now);
  return (
    <HorizontalStack gap="gap-3" align="items-center" justify="justify-between" padding="sm" itemSizes={["flex", "end"]} data-older-row={row.sessionId}>
      <VerticalStack gap="gap-0.5">
        <Text text={olderName(row)} size="sm" weight="semibold" truncate />
        {row.firstMessage === '' ? <Text text="No first message found in this transcript." size="xs" tone="muted" italic /> : row.title === '' ? null : <Text text={row.firstMessage} size="xs" tone="muted" truncate />}
        <HorizontalStack gap="gap-2" align="items-center" wrap>
          {row.project === '' ? null : <Text text={row.project} size="xs" mono tooltip={row.cwd} />}
          {age === '' ? null : <Text text={age} size="xs" tone="muted" />}
          {row.model === '' ? null : <Text text={row.model} size="xs" tone="muted" />}
          {row.cwdExists || row.blockedReason !== 'cwd-missing' ? null : <Badge label="folder missing" variant="warning" title={olderBlockedText(row)} />}
        </HorizontalStack>
      </VerticalStack>
      <ButtonAction variant="secondary" size="sm" label="Resume" ariaLabel={`Resume ${olderName(row)}`} disabled={resumeOff !== ''} disabledReason={resumeOff === '' ? undefined : resumeOff} onClick={onResume} />
    </HorizontalStack>
  );
}
