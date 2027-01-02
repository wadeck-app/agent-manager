import { HorizontalStack, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { STATUS_LOOK, type SubagentCounts } from '../subagents/subagentModel.js';
import { StatusChip } from '#dsl-forks/StatusChip.js';

/**
 * The count of each status as icon and number (the status icon is the label: shape and colour), for the header of the panel; `vertical` stacks them for the
 * collapsed rail, where each chip is one image with ONE name ("1 active"), also shown as a tooltip.
 */
export function CountChips({ counts, vertical = false }: { counts: SubagentCounts; vertical?: boolean }) {
  const parts = (['active', 'unknown', 'failed', 'idle'] as const).filter((status) => counts[status] > 0);

  const Stack = vertical ? VerticalStack : HorizontalStack;

  return (
    <Stack gap={vertical ? 'gap-1.5' : 'gap-2'}>
      {parts.map((status) => {
        const look = STATUS_LOOK[status];
        const name = `${counts[status]} ${look.label.toLowerCase()}`;
        return (
          <Tooltip key={status} content={vertical ? name : undefined} side="left" describe={false}>
            <StatusChip
              status={status}
              count={counts[status]}
              name={name}
              textClass={look.text}
              iconClass={look.iconClass}
              vertical={vertical}
            />
          </Tooltip>
        );
      })}
    </Stack>
  );
}
