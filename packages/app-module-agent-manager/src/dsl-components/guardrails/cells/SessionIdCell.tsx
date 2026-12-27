import { Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { subagentOf } from '@/dsl-components/logic/guardrails.js';
import type { DenialDto } from '@/dsl-components/shared.js';

export function SessionIdCell({ denial }: { denial: DenialDto }) {
  const sub = subagentOf(denial.session);
  return (
    <VerticalStack gap="gap-0" align="items-start">
      <Tooltip content={denial.session}>
        <Text text={denial.prefix} mono />
      </Tooltip>
      {denial.sessionName !== '' ? <Text text={denial.sessionName} size="xs" tone="muted" /> : null}
      {sub !== '' ? <Text text={`sub-agent ${sub}`} size="xs" tone="muted" /> : null}
    </VerticalStack>
  );
}
