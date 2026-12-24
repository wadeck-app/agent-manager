import { ButtonAction, HorizontalStack, Text } from '@wadeck-app/dsl-ui';
import type { RemoteRowDto } from '@/commons/remote.js';
import { StateChip } from '../ui/StateChip.js';

/** One remote agent: its state, `<machine>/<agent>`, its folder (marked "last answer" when the machine did not answer the last check). */
export function RemoteRow({ row, selected, onSelect }: { row: RemoteRowDto; selected: boolean; onSelect: () => void }) {
  return (
    <HorizontalStack as="li" gap="gap-2" align="items-center" wrap data-remote-row={row.key} data-remote-stale={row.stale ? 'true' : 'false'}>
      <StateChip state={row.state} />
      <ButtonAction variant="ghost" size="sm" label={row.name} current={selected} ariaExpanded={selected} onClick={onSelect} />
      <Text text={row.stale ? `${row.folder} (last answer)` : row.folder} tone="muted" size="xs" truncate />
      {row.alive && !row.livenessProved ? <Text text="not proved running" tone="warning" size="xs" /> : null}
    </HorizontalStack>
  );
}
