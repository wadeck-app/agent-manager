import { Badge } from '@wadeck-app/dsl-ui';
import type { DenialDto } from '@/dsl-components/shared.js';

export function DecisionCell({ denial }: { denial: DenialDto }) {
  return denial.decision === 'deny' ? (
    <Badge label="Denied" variant="danger" tone="subtle" size="sm" icon="circle-off" />
  ) : (
    <Badge label="Asked" variant="warning" tone="subtle" size="sm" icon="circle-help" title="Asked the user" />
  );
}
