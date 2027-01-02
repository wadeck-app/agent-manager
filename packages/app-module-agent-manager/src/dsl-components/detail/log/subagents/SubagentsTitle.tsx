import { HorizontalStack, Icon, Text } from '@wadeck-app/dsl-ui';
import { CountChips } from '../body/CountChips.js';
import type { SubagentCounts } from './subagentModel.js';

/** The title of every container: the robot icon (`icon`; the open rail leaves it out, its tab button shows it), "70 sub-agents" whole, never cut, and the chips of what needs the eye. */
export function SubagentsTitle({ counts, icon = true }: { counts: SubagentCounts; icon?: boolean }) {
  return (
    <HorizontalStack as="span" gap="gap-2" breakWords>
      {icon ? <Icon name="bot" tone="muted" /> : null}
      <Text text={`${counts.total} sub-agent${counts.total === 1 ? '' : 's'}`} size="xs" weight="medium" wrap="never" />
      <CountChips counts={counts} />
    </HorizontalStack>
  );
}
